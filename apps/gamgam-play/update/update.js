"use strict";

const ownedGrid = document.getElementById("owned-updates");
const externalGrid = document.getElementById("external-updates");
const ownedCount = document.getElementById("owned-count");
const externalCount = document.getElementById("external-count");
const status = document.getElementById("refresh-status");
const refreshButton = document.getElementById("refresh-catalog");
const search = document.getElementById("update-search");

function safeOfficialPage(entry) {
  if (entry.verificationStatus !== "verified_official_publisher_page" ||
      entry.downloadMode !== "publisher_page" || entry.source !== entry.officialPage) return null;
  try {
    const url = new URL(entry.officialPage);
    return url.protocol === "https:" && url.hostname === entry.sourceHost ? url.href : null;
  } catch {
    return null;
  }
}

function makeText(tag, className, value) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.textContent = value;
  return node;
}

function renderOwned(entries) {
  ownedGrid.replaceChildren();
  for (const entry of entries) {
    const card = document.createElement("article");
    card.className = "update-card";
    const state = entry.destinations.some((destination) =>
      destination.verificationStatus === "verified" && destination.actionable === true
    ) ? "إصدار رسمي موثق" : "لا يوجد إصدار منشور موثق";
    card.append(
      makeText("span", "update-state", state),
      makeText("h3", "", entry.name),
      makeText("p", "update-summary", entry.summary),
      makeText("p", "update-meta", "الناشر: " + entry.publisher),
      makeText("p", "update-version", "الإصدار: غير معلن · تاريخ التحديث: غير معلن")
    );
    ownedGrid.append(card);
  }
  ownedCount.textContent = entries.length + " تطبيقات";
  ownedGrid.setAttribute("aria-busy", "false");
}

function renderExternal(entries) {
  const query = search.value.trim().toLocaleLowerCase("ar");
  const filtered = entries.filter((entry) =>
    [entry.name, entry.publisher, entry.summary].join(" ").toLocaleLowerCase("ar").includes(query)
  );
  externalGrid.replaceChildren();
  for (const entry of filtered) {
    const card = document.createElement("article");
    card.className = "update-card";
    card.append(
      makeText("span", "update-state external-state", "مصدر ناشر خارجي"),
      makeText("h3", "", entry.name),
      makeText("p", "update-summary", entry.summary),
      makeText("p", "update-meta", "الناشر: " + entry.publisher),
      makeText("p", "update-version", "آخر إصدار: راجع صفحة الناشر الرسمية")
    );
    const destination = safeOfficialPage(entry);
    if (destination) {
      const link = document.createElement("a");
      link.className = "update-link";
      link.href = destination;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = "افتح صفحة التحديث الرسمية ↗";
      card.append(link);
    } else {
      card.append(makeText("span", "update-link disabled", "الرابط الرسمي غير متاح"));
    }
    externalGrid.append(card);
  }
  externalCount.textContent = filtered.length + " من " + entries.length;
  externalGrid.setAttribute("aria-busy", "false");
  if (!filtered.length) externalGrid.append(makeText("p", "update-empty", "لا توجد نتائج مطابقة لبحثك."));
}

async function loadCatalog() {
  refreshButton.disabled = true;
  status.textContent = "جارٍ تحميل بيانات الدليل…";
  try {
    const [ownedResponse, storeResponse] = await Promise.all([
      fetch("../catalog.json", { cache: "no-store" }),
      fetch("../store-catalog.json", { cache: "no-store" })
    ]);
    if (!ownedResponse.ok || !storeResponse.ok) throw new Error("catalog unavailable");
    const [ownedCatalog, storeCatalog] = await Promise.all([ownedResponse.json(), storeResponse.json()]);
    if (!Array.isArray(ownedCatalog.entries) || !Array.isArray(storeCatalog.entries)) {
      throw new Error("invalid catalog");
    }
    const externalEntries = storeCatalog.entries.filter((entry) =>
      entry.category === "software-updates" &&
      entry.availability === "available" &&
      safeOfficialPage(entry)
    );
    renderOwned(ownedCatalog.entries);
    renderExternal(externalEntries);
    status.textContent = "تم تحميل الدليل. هذا لا يعني فحص البرامج المثبتة على جهازك.";
  } catch {
    ownedGrid.replaceChildren(makeText("p", "update-empty", "تعذر تحميل قائمة تطبيقات GAMGAM."));
    externalGrid.replaceChildren(makeText("p", "update-empty", "تعذر تحميل مصادر التحديث الرسمية. حاول مرة أخرى."));
    ownedGrid.setAttribute("aria-busy", "false");
    externalGrid.setAttribute("aria-busy", "false");
    ownedCount.textContent = "غير متاح";
    externalCount.textContent = "غير متاح";
    status.textContent = "تعذر تحميل الدليل. تحقق من الاتصال ثم أعد المحاولة.";
  } finally {
    refreshButton.disabled = false;
  }
}

refreshButton.addEventListener("click", loadCatalog);
search.addEventListener("input", async () => {
  try {
    const response = await fetch("../store-catalog.json", { cache: "no-store" });
    if (!response.ok) throw new Error("catalog unavailable");
    const catalog = await response.json();
    renderExternal(catalog.entries.filter((entry) =>
      entry.category === "software-updates" &&
      entry.availability === "available" &&
      safeOfficialPage(entry)
    ));
  } catch {
    status.textContent = "تعذر تحديث نتائج البحث. أعد تحميل الدليل.";
  }
});

loadCatalog();