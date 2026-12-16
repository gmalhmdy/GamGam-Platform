"use strict";
const catalogUrl = "microsoft-hub.json";
const grid = document.getElementById("hub-grid");
const search = document.getElementById("hub-search");
const filter = document.getElementById("hub-category");
const message = document.getElementById("hub-message");
const count = document.getElementById("hub-count");
const categoriesNav = document.getElementById("hub-categories");
const kindNames = {product_page:"صفحة المنتج",web_service:"خدمة عبر الويب",download_page:"صفحة تنزيل رسمية"};
const platformNames = {web:"الويب",windows:"Windows",macos:"macOS",android:"Android",ios:"iPhone / iPad",linux:"Linux"};

function officialUrl(entry) {
  try {
    const url = new URL(entry.officialUrl);
    return url.protocol === "https:" && url.hostname === entry.sourceHost && (url.hostname === "microsoft.com" || url.hostname.endsWith(".microsoft.com") || url.hostname === "azure.microsoft.com" || url.hostname === "visualstudio.microsoft.com" || url.hostname === "code.visualstudio.com" || url.hostname === "dotnet.microsoft.com" || url.hostname === "copilot.microsoft.com" || url.hostname === "learn.microsoft.com") ? url.href : null;
  } catch { return null; }
}
function render(entries,categories) {
  const q = search.value.trim().toLocaleLowerCase("ar");
  const category = filter.value;
  const visible = entries.filter(e => [e.name,e.summary,e.accessNote,e.accountNote].join(" ").toLocaleLowerCase("ar").includes(q) && (category === "all" || e.category === category));
  grid.replaceChildren();
  const selectedCategories = categories.filter(c => category === "all" || c.id === category);
  for (const cat of selectedCategories) {
    const items = visible.filter(e => e.category === cat.id);
    if (!items.length) continue;
    const heading = document.createElement("h3");
    heading.className = "hub-category-title";
    heading.textContent = cat.name + " · " + items.length + " أدوات";
    grid.append(heading);
    for (const entry of items) {
      const card = document.createElement("article");
      card.className = "app-card hub-card";
      const top = document.createElement("div");
      top.className = "card-top";
      const symbol = document.createElement("span");
      symbol.className = "app-symbol";
      symbol.setAttribute("aria-hidden","true");
      symbol.textContent = "M";
      const badge = document.createElement("span");
      badge.className = "status available";
      badge.textContent = "مصدر Microsoft رسمي";
      top.append(symbol,badge);
      const title = document.createElement("h3"); title.textContent = entry.name;
      const summary = document.createElement("p"); summary.textContent = entry.summary;
      const kind = document.createElement("span"); kind.className = "hub-kind"; kind.textContent = kindNames[entry.destinationType] || "صفحة رسمية";
      const notes = document.createElement("p"); notes.className = "hub-notes"; notes.textContent = entry.accessNote + " " + entry.accountNote;
      const bottom = document.createElement("div"); bottom.className = "card-bottom";
      const platforms = document.createElement("span"); platforms.className = "platform"; platforms.textContent = entry.platforms.map(p => platformNames[p] || p).join(" · ");
      const href = officialUrl(entry);
      const action = document.createElement(href ? "a" : "span");
      action.className = href ? "hub-action" : "app-action";
      if (href) { action.href=href; action.target="_blank"; action.rel="noopener noreferrer"; action.textContent=entry.destinationType==="download_page"?"التنزيل من Microsoft":"افتح موقع Microsoft"; }
      else action.textContent="الرابط قيد المراجعة";
      bottom.append(platforms,action);
      card.append(top,title,summary,kind,notes,bottom);
      grid.append(card);
    }
  }
  count.textContent = visible.length + " من " + entries.length + " أداة";
  message.textContent = visible.length ? "" : "لا توجد أدوات تطابق البحث أو التصنيف.";
  grid.setAttribute("aria-busy","false");
}
async function start() {
  try {
    const response = await fetch(catalogUrl,{cache:"no-store"});
    if (!response.ok) throw new Error("catalog unavailable");
    const catalog = await response.json();
    if (!Array.isArray(catalog.entries) || !Array.isArray(catalog.categories)) throw new Error("invalid catalog");
    for (const category of catalog.categories) {
      const option = document.createElement("option"); option.value=category.id; option.textContent=category.name; filter.append(option);
      const button = document.createElement("button"); button.type="button"; button.className="hub-category"; button.textContent=category.name; button.setAttribute("aria-pressed","false");
      button.addEventListener("click",()=>{filter.value=category.id;updatePressed();render(catalog.entries,catalog.categories);});
      categoriesNav.append(button);
    }
    function updatePressed(){for(const button of categoriesNav.children)button.setAttribute("aria-pressed",String(button.textContent===filter.options[filter.selectedIndex].textContent && filter.value!=="all"));}
    filter.addEventListener("change",()=>{updatePressed();render(catalog.entries,catalog.categories);});
    search.addEventListener("input",()=>render(catalog.entries,catalog.categories));
    render(catalog.entries,catalog.categories);
  } catch {
    count.textContent="تعذر تحميل الأدوات";
    message.textContent="تعذر تحميل دليل Microsoft الآن. تحقق من الاتصال وحاول مرة أخرى.";
    grid.setAttribute("aria-busy","false");
  }
}
start();