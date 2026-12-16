"use strict";

const filterButtons = [...document.querySelectorAll("[data-filter]")];
const newsCards = [...document.querySelectorAll("[data-category]")];

function setFilter(category) {
  for (const button of filterButtons) {
    const active = button.dataset.filter === category;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", String(active));
  }
  for (const card of newsCards) {
    card.hidden = category !== "all" && card.dataset.category !== category;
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
searchForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const query = searchInput.value.trim();
  searchStatus.textContent = query
    ? "تم استلام عبارة البحث. ربط مزود نتائج البحث والتحقق من شروطه ما زال قيد الإعداد؛ لم نعرض نتائج غير حقيقية."
    : "اكتب كلمة أو موضوعًا للبحث أولًا.";
});

for (const link of document.querySelectorAll("[data-coming]")) {
  link.addEventListener("click", (event) => {
    event.preventDefault();
    searchStatus.textContent = "تطبيق " + link.dataset.coming + " مستقل، وما زال قيد البناء.";
    document.getElementById("top").scrollIntoView({ behavior: "smooth" });
  });
}

setFilter("all");