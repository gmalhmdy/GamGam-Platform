"use strict";

const grid = document.getElementById("app-grid");
const search = document.getElementById("catalog-search");
const filter = document.getElementById("availability-filter");
const message = document.getElementById("catalog-message");
const count = document.getElementById("catalog-count");

const labels = { preview: "معاينة", coming_soon: "قريبًا", available: "متاح", unavailable: "غير متاح" };
const symbols = { "gamgam-search": "⌕", "gamgam-help": "؟", "gamgam-share": "↗", "gamgam-video": "▶", "gamgam-ai": "✧", "gamgam-account": "◎" };

function verifiedDestination(entry) {
  const candidate = (entry.destinations || []).find((item) => {
    if (item.verificationStatus !== "verified" || item.actionable !== true) return false;
    try { return new URL(item.url).protocol === "https:"; } catch { return false; }
  });
  return candidate || null;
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
  platform.textContent = (entry.platforms || []).includes("web") ? "تطبيق ويب" : "المنصات قيد التجهيز";
  const destination = verifiedDestination(entry);
  const action = document.createElement(destination ? "a" : "span");
  action.className = "app-action" + (destination ? " verified" : "");
  if (destination) {
    action.href = destination.url;
    action.target = "_blank";
    action.rel = "noopener noreferrer";
    action.textContent = "افتح التطبيق الرسمي";
  } else {
    action.textContent = entry.availability === "preview" ? "الوجهة لم تُعتمد بعد" : "غير متاح بعد";
    action.setAttribute("aria-label", entry.name + ": " + action.textContent);
  }
  bottom.append(platform, action);
  card.append(top, title, summary, publisher, bottom);
  return card;
}

function render(entries) {
  const query = search.value.trim().toLocaleLowerCase("ar");
  const state = filter.value;
  const visible = entries.filter((entry) => {
    const matchesText = [entry.name, entry.summary, entry.category].join(" ").toLocaleLowerCase("ar").includes(query);
    return matchesText && (state === "all" || entry.availability === state);
  });
  grid.replaceChildren(...visible.map(createCard));
  count.textContent = visible.length + " من " + entries.length + " تطبيقات";
  message.textContent = visible.length ? "" : "لا توجد تطبيقات تطابق البحث أو الحالة المحددة.";
  grid.setAttribute("aria-busy", "false");
}

async function start() {
  try {
    const response = await fetch("catalog.json", { cache: "no-store" });
    if (!response.ok) throw new Error("catalog unavailable");
    const catalog = await response.json();
    if (!Array.isArray(catalog.entries)) throw new Error("invalid catalog");
    render(catalog.entries);
    search.addEventListener("input", () => render(catalog.entries));
    filter.addEventListener("change", () => render(catalog.entries));
  } catch {
    count.textContent = "تعذر تحميل الكتالوج";
    message.textContent = "لم نتمكن من تحميل بيانات التطبيقات الآن. تحقق من الاتصال وحاول مرة أخرى.";
    grid.setAttribute("aria-busy", "false");
  }
}

start();