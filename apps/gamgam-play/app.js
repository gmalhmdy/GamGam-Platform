"use strict";

const grid = document.getElementById("app-grid");
const search = document.getElementById("catalog-search");
const filter = document.getElementById("availability-filter");
const categoryFilter = document.getElementById("category-filter");
const platformFilter = document.getElementById("platform-filter");
const message = document.getElementById("catalog-message");
const count = document.getElementById("catalog-count");

const labels = { preview: "معاينة", coming_soon: "قريبًا", available: "متاح", unavailable: "غير متاح" };
const symbols = { "gamgam-search": "⌕", "gamgam-help": "؟", "gamgam-share": "↗", "gamgam-video": "▶", "gamgam-ai": "✧", "gamgam-account": "◎", telegram: "➤", signal: "S", vlc: "▶", firefox: "◉", whatsapp: "W", chatgpt: "✧", canva: "C", discord: "D", chrome: "◉", spotify: "♫", zoom: "Z", facebook: "f", tiktok: "♪", instagram: "◎", "cib-mobile": "CIB", "bm-online": "BM", "nbe-mobile": "NBE", "nbk-egypt-mobile": "NBK", "alexbank-mobile": "ALEX" };
const platformNames = { android: "Android", ios: "iPhone / iPad", windows: "Windows", macos: "macOS", linux: "Linux", web: "الويب", multi: "متعدد الأنظمة" };

function verifiedDestination(entry) {
  const candidate = (entry.destinations || []).find((item) => {
    if (item.verificationStatus !== "verified" || item.actionable !== true) return false;
    try { return new URL(item.url).protocol === "https:"; } catch { return false; }
  });
  return candidate || null;
}

function verifiedPublisherPage(entry) {
  if (entry.verificationStatus !== "verified_official_publisher_page" ||
      entry.downloadMode !== "publisher_page" ||
      !entry.officialPage || entry.source !== entry.officialPage) return null;
  try {
    const url = new URL(entry.officialPage);
    return url.protocol === "https:" && url.hostname === entry.sourceHost ? url.href : null;
  } catch {
    return null;
  }
}

function createCard(entry) {
  const card = document.createElement("article");
  card.className = "app-card";
  const top = document.createElement("div");
  top.className = "card-top";
  const symbol = document.createElement("span");
  symbol.className = "app-symbol";
  symbol.setAttribute("aria-hidden", "true");
  symbol.textContent = symbols[entry.id] || "G";
  const status = document.createElement("span");
  status.className = "status" + (entry.availability === "available" ? " available" : "");
  status.textContent = labels[entry.availability] || "الحالة غير محددة";
  top.append(symbol, status);

  const title = document.createElement("h3");
  title.textContent = entry.name;
  const summary = document.createElement("p");
  summary.textContent = entry.summary;
  const publisher = document.createElement("div");
  publisher.className = "publisher";
  publisher.textContent = "الناشر: " + (entry.publisher || "غير محدد");

  const bottom = document.createElement("div");
  bottom.className = "card-bottom";
  const platform = document.createElement("span");
  platform.className = "platform";
  const supported = (entry.platforms || []).map((item) => platformNames[item] || item);
  platform.textContent = supported.length ? supported.join(" · ") : "المنصات قيد التجهيز";

  const externalUrl = verifiedPublisherPage(entry);
  const internalUrl = verifiedDestination(entry);
  const href = externalUrl || (internalUrl && internalUrl.url);
  const action = document.createElement(href ? "a" : "span");
  action.className = "app-action" + (href ? " verified" : "");
  if (href) {
    action.href = href;
    action.target = "_blank";
    action.rel = "noopener noreferrer";
    action.textContent = externalUrl ? "صفحة التنزيل الرسمية" : "افتح التطبيق الرسمي";
  } else {
    action.textContent = entry.availability === "preview" ? "الوجهة لم تُعتمد بعد" : "غير متاح بعد";
    action.setAttribute("aria-label", entry.name + ": " + action.textContent);
  }
  bottom.append(platform, action);
  card.append(top, title, summary, publisher, bottom);

  if (externalUrl) {
    const source = document.createElement("p");
    source.className = "source-note";
    source.textContent = "التنزيل من موقع الناشر: " + entry.sourceHost;
    card.append(source);
  }
  return card;
}

function render(entries) {
  const query = search.value.trim().toLocaleLowerCase("ar");
  const state = filter.value;
  const category = categoryFilter.value;
  const platform = platformFilter.value;
  const visible = entries.filter((entry) => {
    const matchesText = [entry.name, entry.summary, entry.category, entry.publisher].join(" ").toLocaleLowerCase("ar").includes(query);
    const matchesState = state === "all" || entry.availability === state;
    const matchesCategory = category === "all" || entry.category === category;
    const matchesPlatform = platform === "all" || (entry.platforms || []).includes(platform);
    return matchesText && matchesState && matchesCategory && matchesPlatform;
  });
  grid.replaceChildren(...visible.map(createCard));
  count.textContent = visible.length + " من " + entries.length + " تطبيقات";
  message.textContent = visible.length ? "" : "لا توجد تطبيقات تطابق البحث أو عوامل التصفية.";
  grid.setAttribute("aria-busy", "false");
}

async function start() {
  try {
    const [internalResponse, externalResponse] = await Promise.all([
      fetch("catalog.json", { cache: "no-store" }),
      fetch("store-catalog.json", { cache: "no-store" }),
    ]);
    if (!internalResponse.ok || !externalResponse.ok) throw new Error("catalog unavailable");
    const internalCatalog = await internalResponse.json();
    const externalCatalog = await externalResponse.json();
    if (!Array.isArray(internalCatalog.entries) || !Array.isArray(externalCatalog.entries)) throw new Error("invalid catalog");
    const entries = [...internalCatalog.entries, ...externalCatalog.entries];
    render(entries);
    [search, filter, categoryFilter, platformFilter].forEach((control) => {
      control.addEventListener(control.tagName === "INPUT" ? "input" : "change", () => render(entries));
    });
  } catch {
    count.textContent = "تعذر تحميل الكتالوج";
    message.textContent = "لم نتمكن من تحميل بيانات المتجر الآن. تحقق من الاتصال وحاول مرة أخرى.";
    grid.setAttribute("aria-busy", "false");
  }
}

start();
