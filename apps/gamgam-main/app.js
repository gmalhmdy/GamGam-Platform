"use strict";

const filterButtons = [...document.querySelectorAll("[data-filter]")];
const newsGrid = document.getElementById("news-grid");
const newsEmpty = document.getElementById("news-empty");
const newsStatus = document.getElementById("news-status");
let activeCategory = "all";
let activeQuery = "";

function setFilter(category) {
  activeCategory = category;
  for (const button of filterButtons) {
    const active = button.dataset.filter === category;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", String(active));
  }
  for (const panel of document.querySelectorAll(".news-secondary-grid [data-category]")) {
    panel.hidden = category !== "all" && panel.dataset.category !== category;
  }
  applyCardVisibility();
}

function applyCardVisibility() {
  const cards = [...newsGrid.querySelectorAll(".news-card[data-category]")];
  for (const card of cards) {
    const matchesCategory = activeCategory === "all" || card.dataset.category === activeCategory;
    const matchesQuery = !activeQuery || card.textContent.toLocaleLowerCase("ar").includes(activeQuery);
    card.hidden = !matchesCategory || !matchesQuery;
  }
  updateEmptyState();
}

function updateEmptyState() {
  const visible = [...newsGrid.querySelectorAll(".news-card[data-category]")].some((card) => !card.hidden);
  newsEmpty.hidden = visible;
  if (!visible && newsGrid.dataset.loaded === "true") {
    newsEmpty.textContent = activeQuery
      ? "لم نعثر على أخبار تطابق عبارة البحث داخل الأخبار المحمّلة."
      : activeCategory === "all"
        ? "لم تصل أخبار من المصادر الآن. حاول التحديث بعد قليل."
        : "لا توجد أخبار متاحة في هذا القسم حاليًا.";
  }
}

function safeDate(value) {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime())
    ? new Intl.DateTimeFormat("ar-EG", { dateStyle: "medium", timeStyle: "short" }).format(date)
    : "وقت النشر غير متاح لدى المصدر";
}

function safePublisherUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : "";
  } catch {
    return "";
  }
}

function renderNews(items) {
  newsGrid.replaceChildren();
  for (const item of items) {
    const articleUrl = safePublisherUrl(item && item.url);
    if (!item || !item.title || !articleUrl) continue;
    const card = document.createElement("article");
    card.className = "news-card";
    card.dataset.category = item.category || "egypt";

    const category = document.createElement("span");
    category.className = "news-card-category";
    category.textContent = ({ egypt: "مصر", world: "العالم", love: "الحب والعلاقات", "arab-currencies": "العملات العربية", accidents: "حوادث وطرق", gold: "الذهب", dollar: "الدولار", sports: "الرياضة" })[card.dataset.category] || "أخبار";

    const title = document.createElement("h3");
    const link = document.createElement("a");
    link.href = articleUrl;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = item.title;
    title.append(link);

    const meta = document.createElement("p");
    meta.className = "news-card-meta";
    const source = document.createElement("strong");
    source.textContent = item.source || "المصدر الأصلي";
    meta.append(source, document.createTextNode(" · " + safeDate(item.published_at)));

    const summaryText = typeof item.summary === "string" ? item.summary.trim() : "";
    let summary = null;
    if (summaryText) {
      summary = document.createElement("p");
      summary.className = "news-card-summary";
      summary.textContent = summaryText.slice(0, 650);
    }

    const imageUrl = safePublisherUrl(item.image_url);
    if (imageUrl) {
      const figure = document.createElement("figure");
      figure.className = "news-card-figure";
      const image = document.createElement("img");
      image.src = imageUrl;
      image.alt = "صورة مرفقة بالخبر من " + (item.image_source || item.source || "الناشر الأصلي");
      image.loading = "lazy";
      image.decoding = "async";
      image.referrerPolicy = "no-referrer";
      const caption = document.createElement("figcaption");
      caption.textContent = "الصورة: " + (item.image_source || item.source || "المصدر الأصلي");
      figure.append(image, caption);
      card.append(category, figure, title, meta);
    } else {
      card.append(category, title, meta);
    }
    if (summary) card.append(summary);

    const readMore = document.createElement("a");
    readMore.className = "news-card-readmore";
    readMore.href = articleUrl;
    readMore.target = "_blank";
    readMore.rel = "noopener noreferrer";
    readMore.textContent = "اقرأ التفاصيل لدى المصدر الأصلي ←";
    card.append(readMore);
    newsGrid.append(card);
  }
  newsGrid.dataset.loaded = "true";
  newsGrid.setAttribute("aria-busy", "false");
  setFilter(activeCategory);
}

async function loadNews() {
  newsStatus.textContent = "جارٍ تحديث الأخبار";
  newsGrid.setAttribute("aria-busy", "true");
  try {
    const response = await fetch("data/news.json", { cache: "no-store" });
    if (!response.ok) throw new Error("news feed unavailable");
    const payload = await response.json();
    if (!Array.isArray(payload.items)) throw new Error("invalid news payload");
    renderNews(payload.items);
    const updated = safeDate(payload.generated_at);
    newsStatus.textContent = payload.items.length
      ? "آخر تحديث: " + updated
      : "المصادر لم ترسل أخبارًا حاليًا";
    if (!payload.items.length) newsEmpty.textContent = "لا توجد أخبار متاحة الآن من المصادر المتصلة.";
  } catch {
    newsGrid.setAttribute("aria-busy", "false");
    newsGrid.dataset.loaded = "true";
    newsStatus.textContent = "تعذر تحديث الأخبار";
    newsEmpty.textContent = "تعذر تحميل موجز الأخبار الآن. تحقق من اتصال الإنترنت وحاول لاحقًا.";
    newsEmpty.hidden = false;
  }
}

for (const button of filterButtons) {
  button.addEventListener("click", () => setFilter(button.dataset.filter));
}
for (const link of document.querySelectorAll("[data-topic]")) {
  link.addEventListener("click", () => setFilter(link.dataset.topic));
}

const searchForm = document.getElementById("search-form");
const searchInput = document.getElementById("site-search");
const searchStatus = document.getElementById("search-status");
const priceStatus = document.getElementById("price-status");
searchForm.addEventListener("submit", (event) => {
  event.preventDefault();
  activeQuery = searchInput.value.trim().toLocaleLowerCase("ar");
  setFilter("all");
  const matches = [...newsGrid.querySelectorAll(".news-card[data-category]")].filter((card) => !card.hidden).length;
  searchStatus.textContent = activeQuery
    ? newsGrid.dataset.loaded === "true"
      ? "نتائج البحث داخل موجز أخبار GAMGAM: " + matches + ". البحث الشامل في مواقع الإنترنت لم يُربط بعد."
      : "جاري تحميل الأخبار للبحث فيها. البحث الشامل في مواقع الإنترنت لم يُربط بعد."
    : "اكتب كلمة أو موضوعًا للبحث أولًا.";
});

searchInput.addEventListener("input", () => {
  if (!searchInput.value.trim() && activeQuery) {
    activeQuery = "";
    applyCardVisibility();
    searchStatus.textContent = "تم إظهار أخبار الموجز مرة أخرى.";
  }
});

for (const link of document.querySelectorAll("[data-coming]")) {
  link.addEventListener("click", (event) => {
    event.preventDefault();
    searchStatus.textContent = "تطبيق " + link.dataset.coming + " مستقل، وما زال قيد البناء.";
    document.getElementById("top").scrollIntoView({ behavior: "smooth" });
  });
}


async function loadMarketPrices() {
  if (!priceStatus) return;
  priceStatus.textContent = "جارٍ تحديث الأسعار من المصدر";
  try {
    const response = await fetch("https://getdaleelak.com/api/v1/feed.json?asset=us-dollar,gold-21k,gold-24k,gold-18k");
    if (!response.ok) throw new Error("price feed unavailable");
    const payload = await response.json();
    if (!Array.isArray(payload.assets)) throw new Error("invalid price payload");
    const bySlug = new Map(payload.assets.map((asset) => [asset.slug, asset]));
    const number = (value, decimals = 2) => Number.isFinite(value)
      ? new Intl.NumberFormat("ar-EG", { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(value)
      : "غير متاح";
    const setPrice = (id, value, decimals = 2) => {
      const node = document.getElementById(id);
      if (node) node.textContent = number(value, decimals);
    };
    const renderAsset = (slug, prefix) => {
      const asset = bySlug.get(slug);
      if (!asset) {
        setPrice(prefix + "-dealer-sells", null);
        setPrice(prefix + "-dealer-buys", null);
        const missingStamp = document.getElementById(prefix + "-asof");
        if (missingStamp) missingStamp.textContent = "لا توجد بيانات لهذا العيار من المصدر حاليًا";
        return false;
      }
      const freshness = asset.freshness;
      const observedAt = asset.observedAt ? new Date(asset.observedAt) : null;
      const fresh = freshness && freshness.stale === false && freshness.state === "fresh" && observedAt && !Number.isNaN(observedAt.getTime());
      const buy = asset.directions && asset.directions.buy && asset.directions.buy.best;
      const sell = asset.directions && asset.directions.sell && asset.directions.sell.best;
      const usable = (quote) => fresh && quote && Number.isFinite(quote.value) && quote.sellerAr;
      setPrice(prefix + "-dealer-sells", usable(sell) ? sell.value : null, asset.decimals);
      setPrice(prefix + "-dealer-buys", usable(buy) ? buy.value : null, asset.decimals);
      const sellers = document.getElementById(prefix + "-sellers");
      if (sellers) sellers.textContent = fresh ? "مصدر البيع: " + (sell && sell.sellerAr || "غير متاح") + " · مصدر الشراء: " + (buy && buy.sellerAr || "غير متاح") : "تم إخفاء السعر لعدم تأكيد حداثة البيانات.";
      const stamp = document.getElementById(prefix + "-asof");
      if (stamp) stamp.textContent = fresh ? "وقت الرصد: " + safeDate(asset.observedAt) + " · تاريخ السعر: " + asset.asOf : "لا يوجد تحديث حديث مؤكد من المصدر؛ لا تعتمد على رقم قديم.";
      return true;
    };
    const found = [
      renderAsset("gold-21k", "gold-21k"),
      renderAsset("gold-24k", "gold-24k"),
      renderAsset("gold-18k", "gold-18k"),
      renderAsset("us-dollar", "usd")
    ].filter(Boolean).length > 0;
    if (!found) throw new Error("no supported assets");
    priceStatus.textContent = "آخر تحديث للبيانات: " + (payload.generatedAt ? safeDate(payload.generatedAt) : "غير متاح");
  } catch {
    priceStatus.textContent = "تعذر جلب الأسعار الآن؛ استخدم رابط المصدر للتحقق من آخر سعر.";
    for (const id of ["gold-21k-dealer-sells","gold-21k-dealer-buys","gold-24k-dealer-sells","gold-24k-dealer-buys","gold-18k-dealer-sells","gold-18k-dealer-buys","usd-dealer-sells","usd-dealer-buys"]) {
      const node = document.getElementById(id);
      if (node) node.textContent = "غير متاح";
    }
  }
}

setFilter("all");
loadNews();
loadMarketPrices();
