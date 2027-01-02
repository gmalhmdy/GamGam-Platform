"use strict";

const grid = document.getElementById("app-grid");
const search = document.getElementById("catalog-search");
const filter = document.getElementById("availability-filter");
const categoryFilter = document.getElementById("category-filter");
const platformFilter = document.getElementById("platform-filter");
const message = document.getElementById("catalog-message");
const count = document.getElementById("catalog-count");

const labels = { preview: "نسخة معاينة", coming_soon: "ضمن خطة التنفيذ", available: "متاح", unavailable: "غير متاح" };
const symbols = { "gamgam-search": "⌕", "gamgam-help": "؟", "gamgam-share": "↗", "gamgam-video": "▶", "gamgam-ai": "✧", "gamgam-account": "◎", telegram: "➤", signal: "S", vlc: "▶", firefox: "◉", whatsapp: "W", chatgpt: "✧", canva: "C", discord: "D", chrome: "◉", spotify: "♫", zoom: "Z", facebook: "f", tiktok: "♪", instagram: "◎", "cib-mobile": "C", "bm-online": "BM", "nbe-mobile": "N", "nbk-egypt-mobile": "N", "alexbank-mobile": "A", "patch-my-pc-updater": "P", unigetui: "U", "ninite-updater": "N", "microsoft-defender": "M", malwarebytes: "M", "avast-one": "A", "vodafone-cash": "V", "orange-cash": "O", "etisalat-money": "e&", "we-pay": "WE", "instapay-egypt": "IP", myfawry: "F", meeza: "M", payby: "P" };
const platformNames = { android: "Android", ios: "iPhone / iPad", windows: "Windows", macos: "macOS", linux: "Linux", web: "الويب", multi: "متعدد الأنظمة" };

function verifiedDestination(entry) {
  const candidate = (entry.destinations || []).find((item) => {
    if (item.verificationStatus !== "verified" || item.actionable !== true) return false;
    try { return new URL(item.url).protocol === "https:"; } catch { return false; }
  });
  return candidate || null;
}

function verifiedPublisherPages(entry, region) {
  if (entry.regionalAvailability && entry.regionalAvailability[region] !== "available") return [];
  if (entry.verificationStatus !== "verified_official_publisher_page" ||
      entry.downloadMode !== "publisher_page") return [];
  if (Array.isArray(entry.officialDownloads) && entry.officialDownloads.length) {
    return entry.officialDownloads.filter((item) => {
      try {
        const url = new URL(item.url);
        return url.protocol === "https:" && url.hostname === item.sourceHost &&
          ["android", "ios"].includes(item.platform) && (!item.region || item.region === region);
      } catch { return false; }
    });
  }
  if (!entry.officialPage || entry.source !== entry.officialPage) return [];
  try {
    const url = new URL(entry.officialPage);
    return url.protocol === "https:" && url.hostname === entry.sourceHost
      ? [{ platform: "publisher", url: url.href, sourceHost: entry.sourceHost }]
      : [];
  } catch { return []; }
}

function publisherIconUrl(entry) {
  if (entry.verificationStatus !== "verified_official_publisher_page" ||
      entry.downloadMode !== "publisher_page" || !entry.officialPage ||
      entry.source !== entry.officialPage) return "";
  try {
    const page = new URL(entry.officialPage);
    if (page.protocol !== "https:" || page.hostname !== entry.sourceHost) return "";
    return new URL("/favicon.ico", page.origin).href;
  } catch { return ""; }
}


function verifiedReleaseInstallers(entry) {
  if (!Array.isArray(entry.installers)) return [];
  return entry.installers.filter((release) => {
    if (release.status !== "published" || release.verificationStatus !== "verified") return false;
    if (!/^[a-f0-9]{64}$/i.test(release.sha256 || "")) return false;
    if (!Number.isSafeInteger(release.sizeBytes) || release.sizeBytes <= 0 || release.sizeBytes >= 2 * 1024 * 1024 * 1024) return false;
    if (!["android", "windows", "macos", "linux"].includes(release.platform)) return false;
    if (!release.version || !release.tag || !release.fileName || !release.sourceRepository) return false;
    if (entry.publisher !== "GAMGAM / JAMALCO" && !release.redistributionPermissionReference) return false;
    try {
      const download = new URL(release.downloadUrl);
      const releasePage = new URL(release.releaseUrl);
      const repositoryParts = release.sourceRepository.split("/");
      if (repositoryParts.length !== 2) return false;
      const [owner, repository] = repositoryParts;
      const downloadParts = download.pathname.split("/").filter(Boolean);
      const releaseParts = releasePage.pathname.split("/").filter(Boolean);
      return download.protocol === "https:" && releasePage.protocol === "https:" &&
        download.hostname === "github.com" && releasePage.hostname === "github.com" &&
        owner && repository && downloadParts.length >= 6 && releaseParts.length === 5 &&
        downloadParts[0] === owner && downloadParts[1] === repository &&
        releaseParts[0] === owner && releaseParts[1] === repository &&
        downloadParts[2] === "releases" && downloadParts[3] === "download" &&
        releaseParts[2] === "releases" && releaseParts[3] === "tag" &&
        downloadParts[4] === release.tag && releaseParts[4] === release.tag &&
        decodeURIComponent(downloadParts.slice(5).join("/")) === release.fileName;
    } catch { return false; }
  });
}

function createIcon(entry) {
  const icon = document.createElement("span");
  icon.className = "app-icon";
  icon.setAttribute("aria-hidden", "true");
  const fallback = document.createElement("span");
  fallback.className = "app-icon-fallback";
  fallback.textContent = symbols[entry.id] || (entry.name || "G").trim().slice(0, 1).toUpperCase();
  const url = publisherIconUrl(entry);
  if (url) {
    const image = document.createElement("img");
    image.src = url;
    image.alt = "";
    image.loading = "lazy";
    image.referrerPolicy = "no-referrer";
    image.addEventListener("error", () => { image.remove(); icon.append(fallback); }, { once: true });
    icon.append(image);
  } else {
    icon.append(fallback);
  }
  return icon;
}

function createCard(entry, region) {
  const card = document.createElement("details");
  card.className = "app-card";
  const tile = document.createElement("summary");
  tile.className = "app-tile";
  const icon = createIcon(entry);
  const title = document.createElement("span");
  title.className = "app-name";
  title.textContent = entry.name;
  const status = document.createElement("span");
  status.className = "status " + (entry.availability === "available" ? "available" : entry.availability === "coming_soon" ? "planned" : entry.availability === "preview" ? "preview" : "");
  status.textContent = entry.catalogVisibility === "global" ? "في الدليل العالمي" : (labels[entry.availability] || "الحالة غير محددة");
  tile.append(icon, title, status);

  const details = document.createElement("div");
  details.className = "app-details";
  const heading = document.createElement("h3");
  heading.textContent = entry.name;
  const summary = document.createElement("p");
  summary.textContent = entry.summary || "لا يوجد وصف إضافي متاح حاليًا.";
  const publisher = document.createElement("div");
  publisher.className = "publisher";
  publisher.textContent = "الناشر: " + (entry.publisher || "غير محدد");
  const publisherClassLabels = {
    jamalco_owned: "تطبيق مملوك لـ JAMALCO",
    third_party_authorized: "ناشر خارجي — إعادة التوزيع بإذن موثق",
    open_source: "مشروع مفتوح المصدر — الترخيص موثق",
    official_link_only: "ناشر خارجي — روابط رسمية فقط",
  };
  const publisherClass = document.createElement("div");
  publisherClass.className = "publisher-class";
  publisherClass.textContent = publisherClassLabels[entry.publisherClass] || "تصنيف الناشر قيد المراجعة";
  details.append(publisherClass);
  if (entry.publisherClass === "official_link_only") {
    const rights = document.createElement("p");
    rights.className = "source-note";
    rights.textContent = "GAMGAM Play يفتح المصدر الرسمي فقط؛ لا يستضيف هذا التطبيق ولا يعيد توزيع ملفاته. ترخيص إعادة التوزيع غير معتمد."; 
    details.append(rights);
  }

  const platform = document.createElement("div");
  platform.className = "platform";
  const supported = (entry.platforms || []).map((item) => platformNames[item] || item);
  platform.textContent = supported.length ? "الأجهزة: " + supported.join(" · ") : "التوافق مع الأجهزة سيُحدد أثناء التطوير.";

  details.append(heading, summary, publisher, platform);

  if (entry.regionalAvailability) {
    const regional = document.createElement("p");
    regional.className = "regional-status";
    const regionState = entry.regionalAvailability[region] || "unknown";
    const regionLabels = { available: "متاح حسب بيانات الناشر", unavailable: "غير متاح في هذه المنطقة", unverified: "التوفر في هذه المنطقة غير مؤكد", unknown: "لم يتم التحقق من التوفر في هذه المنطقة" };
    regional.textContent = (region === "EG" ? "مصر: " : "المنطقة المختارة: ") + (regionLabels[regionState] || regionLabels.unknown);
    details.append(regional);
  }

  if (entry.availability === "coming_soon" && entry.publisher === "GAMGAM / JAMALCO") {
    const plan = document.createElement("p");
    plan.className = "development-note";
    const development = entry.development || {};
    plan.textContent = development.priority
      ? "ترتيب التنفيذ: " + development.priority + " — " + (development.nextStep || "سيتم تحديد الخطوة التالية في خطة التطوير.")
      : "مدرج في خطة تنفيذ تطبيقات GAMGAM. لا يوجد تشغيل أو رابط تنزيل قبل اكتمال البناء والاختبار.";
    details.append(plan);
  }

  const actions = document.createElement("div");
  actions.className = "card-actions";
  const externalPages = verifiedPublisherPages(entry, region);
  const internalUrl = verifiedDestination(entry);
  const releaseInstallers = verifiedReleaseInstallers(entry);
  if (releaseInstallers.length) {
    for (const release of releaseInstallers) {
      const action = document.createElement("a");
      action.className = "app-action verified";
      action.href = release.downloadUrl;
      action.textContent = "تنزيل " + (platformNames[release.platform] || release.platform) + " — " + release.version;
      action.rel = "noopener noreferrer";
      actions.append(action);
    }
    const integrity = document.createElement("p");
    integrity.className = "source-note";
    integrity.textContent = "ملف إصدار منشور عبر GitHub Releases. بصمة SHA-256 مسجلة للمراجعة؛ لا يعني ذلك إجراء فحص فيروسات أو شهادة أمان.";
    details.append(integrity);
    if (entry.preview?.type === "web") {
      const previewAction = document.createElement("a");
      previewAction.className = "app-action";
      previewAction.href = entry.preview.url;
      previewAction.target = "_blank";
      previewAction.rel = "noopener noreferrer";
      previewAction.textContent = "فتح معاينة الويب";
      actions.append(previewAction);
    }
  } else if (entry.preview?.type === "web" && entry.preview.verificationStatus === "declared_unverified") {
    let previewUrl = null;
    try {
      const candidate = new URL(entry.preview.url);
      const source = new URL(entry.preview.source);
      if (candidate.protocol === "https:" && candidate.hostname === entry.preview.sourceHost &&
          source.protocol === "https:" && source.hostname === "github.com") previewUrl = candidate.href;
    } catch { /* Invalid or untrusted preview URL: do not render an action. */ }
    if (previewUrl) {
      const action = document.createElement("a");
      action.className = "app-action";
      action.href = previewUrl;
      action.target = "_blank";
      action.rel = "noopener noreferrer";
      action.textContent = "فتح معاينة الويب";
      actions.append(action);
      const source = document.createElement("p");
      source.className = "source-note";
      source.textContent = "هذه معاينة ويب معلنة من مصدر المشروع ولم يتم التحقق من إتاحتها الحية. لا يوجد ملف تثبيت موثّق لهذا التطبيق.";
      details.append(source);
    }
  } else if (externalPages.length) {
    externalPages.forEach((destination) => {
      const action = document.createElement("a");
      action.className = "app-action verified";
      action.href = destination.url;
      action.target = "_blank";
      action.rel = "noopener noreferrer";
      action.textContent = destination.platform === "android" ? "تنزيل Android" :
        destination.platform === "ios" ? "تنزيل iPhone" : "صفحة الناشر الرسمية";
      actions.append(action);
    });
  } else if (internalUrl && (!entry.regionalAvailability || entry.regionalAvailability[region] === "available")) {
    const action = document.createElement("a");
    action.className = "app-action verified";
    action.href = internalUrl.url;
    action.target = "_blank";
    action.rel = "noopener noreferrer";
    action.textContent = "افتح التطبيق الرسمي";
    actions.append(action);
  } else {
    const note = document.createElement("span");
    note.className = "app-action";
    note.textContent = entry.regionalAvailability && entry.regionalAvailability[region] !== "available" ? "لا يوجد تنزيل رسمي مؤكد لهذه المنطقة" : entry.availability === "preview" ? "الوجهة لم تُعتمد بعد" :
      entry.availability === "coming_soon" ? "التطوير لم يكتمل بعد" : "لا يوجد رابط متاح";
    note.setAttribute("aria-label", entry.name + ": " + note.textContent);
    actions.append(note);
  }
  details.append(actions);

  if (externalPages.length) {
    const source = document.createElement("p");
    source.className = "source-note";
    source.textContent = "روابط رسمية من الناشر أو متجر التطبيقات المعتمد.";
    details.append(source);
  }
  card.append(tile, details);
  return card;
}

function render(entries) {
  const query = search.value.trim().toLocaleLowerCase("ar");
  const state = filter.value;
  const category = categoryFilter.value;
  const platform = platformFilter.value;
  const region = document.getElementById("region-filter").value;
  const visible = entries.filter((entry) => {
    const matchesText = [entry.name, entry.summary, entry.category, entry.publisher].join(" ").toLocaleLowerCase("ar").includes(query);
    const matchesState = state === "all" || entry.availability === state;
    const matchesCategory = category === "all" || entry.category === category;
    const matchesPlatform = platform === "all" || (entry.platforms || []).includes(platform);
    return matchesText && matchesState && matchesCategory && matchesPlatform;
  });
  grid.replaceChildren(...visible.map((entry) => createCard(entry, region)));
  count.textContent = visible.length + " من " + entries.length + " تطبيق";
  message.textContent = visible.length ? "" : "لا توجد تطبيقات تطابق البحث أو عوامل التصفية.";
  grid.setAttribute("aria-busy", "false");
}

async function start() {
  try {
    const [internalResponse, externalResponse, previewResponse] = await Promise.all([
      fetch("catalog.json", { cache: "no-store" }),
      fetch("store-catalog.json", { cache: "no-store" }),
      fetch("preview-catalog.json", { cache: "no-store" }),
    ]);
    if (!internalResponse.ok || !externalResponse.ok || !previewResponse.ok) throw new Error("catalog unavailable");
    const internalCatalog = await internalResponse.json();
    const externalCatalog = await externalResponse.json();
    const previewCatalog = await previewResponse.json();
    const entries = [...internalCatalog.entries, ...externalCatalog.entries, ...previewCatalog.entries];
    render(entries);
    [search, filter, categoryFilter, platformFilter, document.getElementById("region-filter")].forEach((control) => {
      control.addEventListener(control.tagName === "INPUT" ? "input" : "change", () => render(entries));
    });
  } catch {
    count.textContent = "تعذر تحميل الكتالوج";
    message.textContent = "لم نتمكن من تحميل بيانات المتجر الآن. تحقق من الاتصال وحاول مرة أخرى.";
    grid.setAttribute("aria-busy", "false");
  }
}

start();
