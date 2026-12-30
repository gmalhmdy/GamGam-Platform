const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const catalogPath = path.join(__dirname, "../../apps/gamgam-play/catalog.json");
const catalog = JSON.parse(fs.readFileSync(catalogPath, "utf8"));

test("catalog contains the seven GAMGAM apps listed by Play", () => {
  assert.equal(catalog.schemaVersion, 1);
  assert.equal(catalog.entries.length, 7);
  assert.deepEqual(
    catalog.entries.map((entry) => entry.id).sort(),
    [
      "gamgam-account",
      "gamgam-ai",
      "gamgam-help",
      "gamgam-main",
      "gamgam-search",
      "gamgam-share",
      "gamgam-video",
    ],
  );
});


test("GAMGAM main portal is a live, actionable first-class Play catalog entry", () => {
  const main = catalog.entries.find((entry) => entry.id === "gamgam-main");
  assert.ok(main);
  assert.equal(main.name, "GAMGAM");
  assert.equal(main.category, "portal");
  assert.equal(main.availability, "available");
  assert.equal(main.destinations.length, 1);
  assert.equal(main.destinations[0].verificationStatus, "verified");
  assert.equal(main.destinations[0].actionable, true);
  assert.equal(main.destinations[0].url, "https://gmalhmdy.github.io/GamGam-Platform/");
  const html = fs.readFileSync(playPagePath, "utf8");
  assert.match(html, /value="portal">المنصة الرئيسية/);
});

test("every catalog entry has required factual metadata", () => {
  for (const entry of catalog.entries) {
    assert.ok(entry.name);
    assert.ok(entry.summary);
    assert.equal(entry.publisher, "GAMGAM / JAMALCO");
    assert.ok(["preview", "coming_soon", "available", "unavailable"].includes(entry.availability));
    assert.ok(Array.isArray(entry.destinations));
  }
});

test("unverified destinations can never be actionable", () => {
  for (const entry of catalog.entries) {
    for (const destination of entry.destinations) {
      if (destination.verificationStatus !== "verified") {
        assert.equal(destination.actionable, false, entry.id);
      }
    }
    if (entry.availability === "coming_soon") {
      assert.equal(entry.destinations.length, 0, entry.id);
    }
  }
});

test("catalog does not invent ratings, download counts, versions, or release dates", () => {
  for (const entry of catalog.entries) {
    assert.equal(Object.hasOwn(entry, "rating"), false);
    assert.equal(Object.hasOwn(entry, "downloadCount"), false);
    assert.equal(Object.hasOwn(entry, "version"), false);
    assert.equal(Object.hasOwn(entry, "releasedAt"), false);
  }
});


const playPagePath = path.join(__dirname, "../../apps/gamgam-play/index.html");
const playScriptPath = path.join(__dirname, "../../apps/gamgam-play/app.js");

test("Play preview page and its catalog assets are present", () => {
  const html = fs.readFileSync(playPagePath, "utf8");
  assert.match(html, /href="styles\.css"/);
  assert.match(html, /src="app\.js"/);
  assert.match(html, /id="app-grid"/);
  assert.match(html, /id="catalog-search"/);
});

test("Play only creates an external action for verified actionable HTTPS destinations", () => {
  const script = fs.readFileSync(playScriptPath, "utf8");
  assert.match(script, /verificationStatus !== "verified"/);
  assert.match(script, /item\.actionable !== true/);
  assert.match(script, /new URL\(item\.url\)\.protocol === "https:"/);
  assert.match(script, /action\.rel = "noopener noreferrer"/);
});

test("Main portal exposes Play and the new Mail preview entry", () => {
  const mainPath = path.join(__dirname, "../../apps/gamgam-main/index.html");
  const html = fs.readFileSync(mainPath, "utf8");
  assert.match(html, /تطبيقات GAMGAM/);
  assert.match(html, /href="mail\//);
  assert.match(html, /href="play\/"/);
});

const gamesPagePath = path.join(__dirname, "../../apps/gamgam-play/games/index.html");
const gamesScriptPath = path.join(__dirname, "../../apps/gamgam-play/games/games.js");
const gamesStylePath = path.join(__dirname, "../../apps/gamgam-play/games/games.css");

test("Play provides four directly playable original games", () => {
  const html = fs.readFileSync(gamesPagePath, "utf8");
  const script = fs.readFileSync(gamesScriptPath, "utf8");
  const style = fs.readFileSync(gamesStylePath, "utf8");
  const store = fs.readFileSync(playPagePath, "utf8");
  assert.match(store, /href="games\/"/);
  assert.match(html, /data-game="xo"/);
  assert.match(html, /data-game="memory"/);
  assert.match(html, /data-game="snake"/);
  assert.match(html, /data-game="2048"/);
  assert.match(html, /id="snake-board"/);
  assert.match(html, /id="number-board"/);
  assert.match(script, /function resetXO/);
  assert.match(script, /function resetMemory/);
  assert.match(script, /function flip/);
  assert.match(script, /function tickSnake/);
  assert.match(script, /function move2048/);
  assert.match(script, /data-direction/);
  assert.match(script, /data-move/);
  assert.match(style, /\.xo-board/);
  assert.match(style, /\.memory-board/);
});

const storeCatalogPath = path.join(__dirname, "../../apps/gamgam-play/store-catalog.json");

test("trusted software store lists publisher download pages only", () => {
  const store = JSON.parse(fs.readFileSync(storeCatalogPath, "utf8"));
  assert.equal(store.policy.onlyOfficialPublisherPages, true);
  assert.equal(store.policy.hostedInstallers, false);
  assert.equal(store.policy.apkMirrors, false);
  assert.ok(store.entries.length >= 11);
  assert.equal(store.schemaVersion, 2);
  const ids = new Set(store.entries.map((entry) => entry.id));
  for (const id of ["whatsapp", "chatgpt", "canva", "discord", "chrome", "spotify", "zoom"]) assert.ok(ids.has(id), id);
  for (const entry of store.entries) {
    assert.equal(entry.catalogVisibility, "global", entry.id);
    assert.ok(["available", "unavailable"].includes(entry.availability));
    if (entry.verificationStatus === "official_publisher_page_region_unverified") {
      assert.equal(entry.regionalAvailability?.EG, "unverified");
      assert.ok(!entry.officialDownloads || entry.officialDownloads.length === 0);
    } else {
      assert.equal(entry.verificationStatus, "verified_official_publisher_page");
    }
    if (entry.regionalAvailability) {
      for (const [region, state] of Object.entries(entry.regionalAvailability)) {
        assert.match(region, /^[A-Z]{2}$/);
        assert.ok(["available", "unavailable", "unverified"].includes(state));
      }
      for (const item of entry.officialDownloads || []) {
        assert.equal(item.region, "EG", entry.id);
      }
    }
    assert.equal(entry.downloadMode, "publisher_page");
    assert.equal(entry.source, entry.officialPage);
    const url = new URL(entry.officialPage);
    assert.equal(url.protocol, "https:");
    assert.equal(url.hostname, entry.sourceHost);
    assert.ok(entry.platforms.length > 0);
    assert.ok(entry.publisher);
  }
});

test("Egyptian bank entries provide platform-specific official store listings", () => {
  const store = JSON.parse(fs.readFileSync(storeCatalogPath, "utf8"));
  const byId = new Map(store.entries.map((entry) => [entry.id, entry]));
  const expected = {
    "cib-mobile": ["https://play.google.com/store/apps/details?id=com.cibeg.ddc1.digitalbanking.live", "https://apps.apple.com/eg/app/cib-mobile-banking-app/id6618151705"],
    "bm-online": ["https://play.google.com/store/apps/details?id=com.BanqueMisr.MobileBanking", "https://apps.apple.com/eg/app/bm-online/id1462899730"],
    "nbe-mobile": ["https://play.google.com/store/apps/details?id=com.ofss.obdx.and.nbe.com.eg", "https://apps.apple.com/eg/app/nbe-mobile/id1596302687"],
    "nbk-egypt-mobile": ["https://play.google.com/store/apps/details?id=com.nbk.mobilegateway.egy", "https://apps.apple.com/eg/app/nbk-egypt-mobile-banking/id6752990919"],
    "alexbank-mobile": ["https://play.google.com/store/apps/details?id=hr.asseco.android.intesa.isbd.mbanking.alex", "https://apps.apple.com/eg/app/alexbank-mobile-banking/id1246718290"],
  };
  for (const [id, urls] of Object.entries(expected)) {
    const entry = byId.get(id);
    assert.ok(entry, id);
    assert.deepEqual(entry.officialDownloads.map((item) => item.url), urls, id);
    for (const item of entry.officialDownloads) {
      assert.equal(item.platform === "android" ? item.sourceHost : item.sourceHost, item.platform === "android" ? "play.google.com" : "apps.apple.com");
      assert.equal(new URL(item.url).protocol, "https:");
    }
  }
  const script = fs.readFileSync(playScriptPath, "utf8");
  assert.match(script, /function verifiedPublisherPages/);
  assert.match(script, /تنزيل Android/);
  assert.match(script, /تنزيل iPhone/);
});

test("store UI exposes search, availability, category, and device filters", () => {
  const html = fs.readFileSync(playPagePath, "utf8");
  const script = fs.readFileSync(playScriptPath, "utf8");
  assert.match(html, /id="category-filter"/);
  assert.match(html, /value="design"/);
  assert.match(html, /value="music"/);
  assert.match(html, /value="video-conferencing"/);
  assert.match(html, /id="platform-filter"/);
  assert.match(script, /store-catalog\.json/);
  assert.match(script, /verifiedPublisherPage/);
  assert.match(script, /entry\.source !== entry\.officialPage/);
  assert.match(script, /noopener noreferrer/);
});

test("social apps and Egyptian bank apps use verified official publisher pages", () => {
  const store = JSON.parse(fs.readFileSync(storeCatalogPath, "utf8"));
  const byId = new Map(store.entries.map((entry) => [entry.id, entry]));
  for (const id of ["facebook", "tiktok", "instagram", "cib-mobile", "bm-online", "nbe-mobile", "nbk-egypt-mobile", "alexbank-mobile"]) {
    assert.ok(byId.has(id), id);
    const entry = byId.get(id);
    assert.equal(entry.availability, "available", id);
    assert.equal(entry.verificationStatus, "verified_official_publisher_page", id);
    assert.equal(entry.downloadMode, "publisher_page", id);
    assert.equal(entry.category, id.endsWith("-mobile") || id === "bm-online" ? "banking" : "social-community", id);
    assert.equal(entry.source, entry.officialPage, id);
    const url = new URL(entry.officialPage);
    assert.equal(url.protocol, "https:", id);
    assert.equal(url.hostname, entry.sourceHost, id);
    assert.ok(entry.publisher, id);
  }
  const html = fs.readFileSync(playPagePath, "utf8");
  assert.match(html, /value="social-community"/);
  assert.match(html, /value="banking"/);
});


const microsoftHubPath = path.join(__dirname, "../../apps/gamgam-play/microsoft/microsoft-hub.json");
const microsoftHubPagePath = path.join(__dirname, "../../apps/gamgam-play/microsoft/index.html");
const microsoftHubScriptPath = path.join(__dirname, "../../apps/gamgam-play/microsoft/hub.js");

test("Microsoft Hub contains at least three distinct official entries in each of seven shelves", () => {
  const hub = JSON.parse(fs.readFileSync(microsoftHubPath, "utf8"));
  assert.equal(hub.categories.length, 7);
  assert.equal(hub.minimumPerCategory, 3);
  const ids = new Set();
  for (const category of hub.categories) {
    const entries = hub.entries.filter((entry) => entry.category === category.id);
    assert.ok(entries.length >= 3, category.id);
    for (const entry of entries) {
      assert.ok(!ids.has(entry.id), "duplicate Microsoft Hub id: " + entry.id);
      ids.add(entry.id);
      assert.ok(entry.name && entry.summary && entry.publisher === "Microsoft");
      assert.ok(["product_page", "web_service", "download_page"].includes(entry.destinationType));
      assert.ok(Array.isArray(entry.platforms) && entry.platforms.length > 0);
      assert.ok(entry.accessNote && entry.accountNote);
      assert.equal(new URL(entry.officialUrl).protocol, "https:");
      assert.equal(new URL(entry.officialUrl).hostname, entry.sourceHost);
      assert.ok(entry.sourceHost === "microsoft.com" || entry.sourceHost.endsWith(".microsoft.com") || entry.sourceHost === "code.visualstudio.com");
    }
  }
  assert.equal(ids.size, hub.entries.length);
});

test("Microsoft Hub is linked from Play and validates Microsoft destinations before opening", () => {
  const store = fs.readFileSync(playPagePath, "utf8");
  const html = fs.readFileSync(microsoftHubPagePath, "utf8");
  const script = fs.readFileSync(microsoftHubScriptPath, "utf8");
  assert.match(store, /href="microsoft\/"/);
  assert.match(html, /id="hub-grid"/);
  assert.match(html, /id="hub-search"/);
  assert.match(script, /function officialUrl/);
  assert.match(script, /url\.protocol === "https:"/);
  assert.match(script, /noopener noreferrer/);
});

const arcadeCatalogPath = path.join(__dirname, "../../apps/gamgam-play/games/arcade-catalog.json");
const arcadePagePath = path.join(__dirname, "../../apps/gamgam-play/games/index.html");
const arcadeScriptPath = path.join(__dirname, "../../apps/gamgam-play/games/arcade.js");
const arcadeStylePath = path.join(__dirname, "../../apps/gamgam-play/games/arcade.css");

test("GAMGAM Arcade contains ten categories with at least three playable games each", () => {
  const arcade = JSON.parse(fs.readFileSync(arcadeCatalogPath, "utf8"));
  assert.equal(arcade.minimumGames, 30);
  assert.equal(arcade.categories.length, 10);
  assert.ok(arcade.games.length >= 30);
  const ids = new Set();
  for (const category of arcade.categories) {
    const games = arcade.games.filter((game) => game.category === category.id);
    assert.ok(games.length >= 3, category.id);
    for (const game of games) {
      assert.ok(!ids.has(game.id), "duplicate arcade game id: " + game.id);
      ids.add(game.id);
      assert.equal(game.playable, true, game.id);
      assert.ok(game.name && game.description && game.type, game.id);
    }
  }
  assert.equal(ids.size, arcade.games.length);
});

test("Arcade page loads its catalog, game engine, and responsive styles", () => {
  const html = fs.readFileSync(arcadePagePath, "utf8");
  const script = fs.readFileSync(arcadeScriptPath, "utf8");
  const style = fs.readFileSync(arcadeStylePath, "utf8");
  assert.match(script, /arcade-catalog\.json/);
  assert.match(html, /id="classic-games-note"/);
  assert.match(script, /getElementById\("classic-games-note"\)/);
  assert.match(html, /src="arcade\.js(?:\?[^"]*)?"/);
  assert.match(html, /href="arcade\.css"/);
  assert.match(html, /id="arcade-games"/);
  assert.match(script, /function startGame/);
  assert.match(script, /function render/);
  assert.match(script, /fetch\(catalogUrl\.href/);
  assert.match(style, /\.arcade-grid/);
  assert.match(style, /@media\(max-width:480px\)/);
});

test("every advertised Arcade game type is connected to a real game-engine handler", () => {
  const arcade = JSON.parse(fs.readFileSync(arcadeCatalogPath, "utf8"));
  const script = fs.readFileSync(arcadeScriptPath, "utf8");
  const handledTypes = [
    "math", "missing", "compare", "count", "pair", "odd", "color",
    "direction", "sequence", "word", "letter", "guess", "rps", "reaction",
  ];
  for (const type of handledTypes) {
    assert.match(script, new RegExp('current\\.type === "' + type + '"'), type);
  }
  const classicRoutes = ["2048", "memory", "snake", "xo", "xo-family"];
  for (const id of classicRoutes) {
    assert.ok(arcade.games.some((game) => game.id === id && game.type === "classic"), id);
    assert.ok(script.includes('"' + id + '"'), "missing classic game route: " + id);
  }
  assert.equal(arcade.games.length, 30);
});


test("software updater and antivirus shelves each contain three verified official apps", () => {
  const store = JSON.parse(fs.readFileSync(storeCatalogPath, "utf8"));
  const expected = {
    "software-updates": ["patch-my-pc-updater", "unigetui", "ninite-updater"],
    antivirus: ["microsoft-defender", "malwarebytes", "avast-one"],
  };
  const byId = new Map(store.entries.map((entry) => [entry.id, entry]));
  for (const [category, ids] of Object.entries(expected)) {
    const entries = store.entries.filter((entry) => entry.category === category);
    assert.equal(entries.length, 3, category);
    for (const id of ids) {
      const entry = byId.get(id);
      assert.ok(entry, id);
      assert.equal(entry.availability, "available", id);
      assert.equal(entry.verificationStatus, "verified_official_publisher_page", id);
      assert.equal(entry.downloadMode, "publisher_page", id);
      assert.equal(entry.source, entry.officialPage, id);
      const url = new URL(entry.officialPage);
      assert.equal(url.protocol, "https:", id);
      assert.equal(url.hostname, entry.sourceHost, id);
      assert.ok(entry.platforms.length > 0, id);
    }
  }
  const html = fs.readFileSync(playPagePath, "utf8");
  assert.match(html, /value="software-updates"/);
  assert.match(html, /value="antivirus"/);
});


test("every software category has at least three entries and unique category filters", () => {
  const store = JSON.parse(fs.readFileSync(storeCatalogPath, "utf8"));
  const counts = new Map();
  for (const entry of store.entries) counts.set(entry.category, (counts.get(entry.category) || 0) + 1);
  for (const [category, total] of counts) assert.ok(total >= 3, category + ": " + total);
  const html = fs.readFileSync(playPagePath, "utf8");
  const select = html.match(/<select id="category-filter">([\s\S]*?)<\/select>/);
  assert.ok(select);
  const values = [...select[1].matchAll(/<option value="([^"]+)"/g)].map((match) => match[1]).filter((value) => value !== "all");
  assert.equal(new Set(values).size, values.length);
  const internal = JSON.parse(fs.readFileSync(catalogPath, "utf8"));
  const previews = JSON.parse(fs.readFileSync(path.join(__dirname, "../../apps/gamgam-play/preview-catalog.json"), "utf8"));
  const allCategories = new Set([...counts.keys(), ...internal.entries.map((entry) => entry.category), ...previews.entries.map((entry) => entry.category)]);
  assert.deepEqual(new Set(values), allCategories);
});

test("seven new core software categories contain three official HTTPS entries each", () => {
  const store = JSON.parse(fs.readFileSync(storeCatalogPath, "utf8"));
  for (const category of ["office-productivity","cloud-storage","creative-tools","education-learning","maps-navigation","developer-tools","password-privacy"]) {
    const entries = store.entries.filter((entry) => entry.category === category);
    assert.ok(entries.length >= 3, category);
    for (const entry of entries) {
      assert.equal(entry.availability, "available", entry.id);
      assert.equal(entry.verificationStatus, "verified_official_publisher_page", entry.id);
      assert.equal(entry.downloadMode, "publisher_page", entry.id);
      assert.equal(entry.source, entry.officialPage, entry.id);
      assert.match(entry.officialPage, /^https:\/\//, entry.id);
      assert.equal(entry.officialPage.split("/")[2], entry.sourceHost, entry.id);
    }
  }
});


const updatePagePath = path.join(__dirname, "../../apps/gamgam-play/update/index.html");
const updateScriptPath = path.join(__dirname, "../../apps/gamgam-play/update/update.js");
const updateStylePath = path.join(__dirname, "../../apps/gamgam-play/update/update.css");

test("GAMGAM Update is linked from Play and has responsive update sections", () => {
  const storePage = fs.readFileSync(playPagePath, "utf8");
  const html = fs.readFileSync(updatePagePath, "utf8");
  const style = fs.readFileSync(updateStylePath, "utf8");
  assert.match(storePage, /href="update\//);
  assert.match(html, /id="owned-updates"/);
  assert.match(html, /id="external-updates"/);
  assert.match(html, /id="refresh-catalog"/);
  assert.match(html, /id="update-search"/);
  assert.match(style, /\.update-grid/);
  assert.match(style, /@media\(max-width:520px\)/);
});

test("GAMGAM Update only links to verified official HTTPS publisher pages", () => {
  const script = fs.readFileSync(updateScriptPath, "utf8");
  assert.match(script, /function safeOfficialPage/);
  assert.match(script, /entry\.verificationStatus !== "verified_official_publisher_page"/);
  assert.match(script, /entry\.source !== entry\.officialPage/);
  assert.match(script, /url\.protocol === "https:" && url\.hostname === entry\.sourceHost/);
  assert.match(script, /noopener noreferrer/);
  assert.match(script, /category === "software-updates"/);
});

test("GAMGAM Update does not claim automatic device scanning or invented versions", () => {
  const html = fs.readFileSync(updatePagePath, "utf8");
  const script = fs.readFileSync(updateScriptPath, "utf8");
  assert.match(html, /لا نفحص البرامج المثبتة/);
  assert.match(html, /ليست متاحة في هذه النسخة/);
  assert.match(script, /الإصدار: غير معلن/);
  assert.match(script, /آخر إصدار: راجع صفحة الناشر الرسمية/);
});


const drivePagePath = path.join(__dirname, "../../apps/gamgam-play/drive/index.html");
test("GAMGAM Drive is discoverable from Play and clearly marked as not yet active", () => {
  const store = fs.readFileSync(playPagePath, "utf8");
  const drive = fs.readFileSync(drivePagePath, "utf8");
  assert.match(store, /href="drive\//);
  assert.match(store, /GAMGAM Drive/);
  assert.match(store, /20 جيجابايت/);
  assert.match(drive, /قريبًا — قيد التجهيز/);
  assert.match(drive, /التخزين الفعلي لم يبدأ بعد/);
  assert.match(drive, /لا يمكنك رفع الملفات أو حفظها الآن/);
  assert.match(drive, /20 جيجابايت/);
  assert.match(drive, /GAMGAM Cloud/);
  assert.match(drive, /النسخ الاحتياطي واختبارات الاستعادة/);
});


test("Play opens on a responsive icon grid before secondary product sections", () => {
  const html = fs.readFileSync(playPagePath, "utf8");
  const style = fs.readFileSync(path.join(__dirname, "../../apps/gamgam-play/styles.css"), "utf8");
  const catalogPosition = html.indexOf('id="app-grid"');
  const arcadePosition = html.indexOf('href="games/"');
  assert.ok(catalogPosition > -1 && arcadePosition > catalogPosition);
  assert.match(html, /كل التطبيقات/);
  assert.match(html, /ضمن خطة التنفيذ/);
  assert.match(style, /grid-template-columns:repeat\(6,minmax\(0,1fr\)\)/);
  assert.match(style, /grid-template-columns:repeat\(4,minmax\(0,1fr\)\)/);
});

test("Play uses selectable icon tiles and opens details without fake launch actions", () => {
  const script = fs.readFileSync(playScriptPath, "utf8");
  assert.match(script, /document\.createElement\("details"\)/);
  assert.match(script, /document\.createElement\("summary"\)/);
  assert.match(script, /function publisherIconUrl/);
  assert.match(script, /page\.hostname !== entry\.sourceHost/);
  assert.match(script, /image\.addEventListener\("error"/);
  assert.match(script, /التطوير لم يكتمل بعد/);
  assert.match(script, /entry\.availability === "coming_soon"/);
});

test("upcoming GAMGAM-owned apps have an explicit execution order and next step", () => {
  const internal = JSON.parse(fs.readFileSync(catalogPath, "utf8"));
  const queued = internal.entries.filter((entry) => entry.publisher === "GAMGAM / JAMALCO" && entry.availability === "coming_soon");
  assert.ok(queued.length >= 4);
  for (const entry of queued) {
    assert.ok(Number.isInteger(entry.development?.priority), entry.id);
    assert.ok(entry.development?.nextStep, entry.id);
  }
  const priorities = queued.map((entry) => entry.development.priority);
  assert.equal(new Set(priorities).size, priorities.length);
});


test("digital payment apps remain globally listed while regional availability controls local downloads", () => {
  const store = JSON.parse(fs.readFileSync(storeCatalogPath, "utf8"));
  const byId = new Map(store.entries.map((entry) => [entry.id, entry]));
  for (const id of ["vodafone-cash", "orange-cash", "etisalat-money", "we-pay", "instapay-egypt", "myfawry", "meeza", "payby"]) {
    const entry = byId.get(id);
    assert.ok(entry, id);
    assert.equal(entry.catalogVisibility, "global", id);
    assert.equal(entry.availability, "available", id);
    assert.ok(entry.regionalAvailability, id);
  }
  const payby = byId.get("payby");
  assert.equal(payby.regionalAvailability.EG, "unverified");
  assert.equal(payby.verificationStatus, "official_publisher_page_region_unverified");
  assert.ok(!payby.officialDownloads || payby.officialDownloads.length === 0);
  for (const id of ["vodafone-cash", "orange-cash", "etisalat-money", "we-pay", "instapay-egypt", "myfawry"]) {
    const entry = byId.get(id);
    assert.equal(entry.regionalAvailability.EG, "available", id);
    assert.ok(entry.officialDownloads.every((item) => item.region === "EG"), id);
  }
});

test("Play provides a country selector and does not treat global listing as local availability", () => {
  const html = fs.readFileSync(playPagePath, "utf8");
  const script = fs.readFileSync(playScriptPath, "utf8");
  assert.match(html, /id="region-filter"/);
  assert.match(html, /value="global"/);
  assert.match(script, /entry\.regionalAvailability\[region\] !== "available"/);
  assert.match(script, /لم يتم التحقق من التوفر في هذه المنطقة/);
});


test("GAMGAM AI is the first planned product and is not falsely marked available", () => {
  const ai = catalog.entries.find((entry) => entry.id === "gamgam-ai");
  assert.ok(ai);
  assert.equal(ai.availability, "coming_soon");
  assert.equal(ai.destinations.length, 0);
  assert.equal(ai.development.priority, 1);
  assert.match(ai.development.nextStep, /الخصوصية/);
  const charterPath = path.join(__dirname, "../../docs/GAMGAM-AI-PRODUCT-CHARTER.md");
  const charter = fs.readFileSync(charterPath, "utf8");
  assert.match(charter, /Cloudflare Workers AI/);
  assert.match(charter, /Z\.ai GLM-4\.7-Flash/);
  assert.match(charter, /لا يوجد مزود STT أو TTS مختار أو متصل/);
  assert.match(charter, /لا تفعيل لخدمة مدفوعة/);
  assert.match(charter, /عدم تخزين نصوص المحادثات/);
});


test("application previews are separate from external software and never masquerade as installers", () => {
  const previews = JSON.parse(fs.readFileSync(path.join(__dirname, "../../apps/gamgam-play/preview-catalog.json"), "utf8"));
  const nakla = previews.entries.find((entry) => entry.id === "nakla");
  assert.ok(nakla);
  assert.equal(nakla.availability, "preview");
  assert.equal(nakla.preview.type, "web");
  assert.equal(nakla.preview.verificationStatus, "declared_unverified");
  assert.deepEqual(nakla.installers, []);
  const store = JSON.parse(fs.readFileSync(storeCatalogPath, "utf8"));
  assert.equal(store.entries.some((entry) => entry.id === "nakla"), false);
  const script = fs.readFileSync(playScriptPath, "utf8");
  assert.match(script, /fetch\("preview-catalog\.json"/);
  assert.match(script, /entry\.preview\?\.type === "web"/);
  assert.equal(previews.policy.previewsAreNotInstallers, true);
  assert.equal(previews.policy.installersRequireVerifiedFiles, true);
  assert.match(script, /لا يوجد ملف تثبيت موثّق لهذا التطبيق/);
});
