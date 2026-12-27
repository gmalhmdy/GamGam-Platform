"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "../../apps/gamgam-main");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const js = fs.readFileSync(path.join(root, "app.js"), "utf8");
const css = fs.readFileSync(path.join(root, "styles.css"), "utf8");
const feedBuilder = fs.readFileSync(path.resolve(__dirname, "../../scripts/build_news_feed.py"), "utf8");

const categories = ["egypt", "gold", "dollar", "world", "sports", "accidents", "love", "arab-currencies"];

test("portal opens on the news feed before discovery and search", () => {
  assert.match(html, /<html lang="ar" dir="rtl">/);
  assert.ok(html.indexOf('id="news"') < html.indexOf('class="hero"'));
  assert.match(html, /id="news-grid"/);
  assert.match(html, /id="search-form"/);
  assert.match(css, /@media/);
});

test("all seven requested categories have a separately filterable entry", () => {
  for (const category of categories) {
    assert.match(html, new RegExp('data-topic="' + category + '"'));
    assert.match(html, new RegExp('data-filter="' + category + '"'));
  }
  for (const category of ["gold", "dollar", "love"]) {
    assert.match(html, new RegExp('data-category="' + category + '"'));
  }
  for (const category of ["egypt", "world", "accidents", "sports", "gold", "dollar", "love"]) {
    assert.ok(js.includes(category), "missing live feed category: " + category);
  }
});

test("news feeds include fallbacks for sections whose primary publishers fail", () => {
  assert.match(feedBuilder, /Google News - أخبار مصر/);
  assert.match(feedBuilder, /Google News - حوادث وطرق مصر/);
  assert.match(feedBuilder, /Google News - أخبار الرياضة/);
  assert.match(feedBuilder, /CATEGORY_LIMITS/);
  assert.match(feedBuilder, /"arab-currencies": 15/);
  assert.match(feedBuilder, /"egypt": 15/);
  assert.match(feedBuilder, /"sports": 10/);
  assert.match(feedBuilder, /"accidents": 10/);
  assert.match(feedBuilder, /select_items\(collected\)/);
});

test("sports news uses an attributed publisher RSS feed", () => {
  assert.ok(feedBuilder.includes('("sports", "اليوم السابع - الرياضة", "https://www.youm7.com/rss/SectionRss?SectionID=298")'));
  assert.match(html, /data-filter="sports"/);
  assert.match(html, /data-topic="sports"/);
  assert.match(js, /sports: "الرياضة"/);
});

test("news cards show publisher attribution, publisher summary, and original link", () => {
  assert.match(html, /الأخبار المعروضة روابط وعناوين من ناشريها الأصليين/);
  assert.match(js, /item\.summary/);
  assert.match(js, /item\.source/);
  assert.match(js, /اقرأ التفاصيل لدى المصدر الأصلي/);
  assert.match(js, /noopener noreferrer/);
  assert.match(js, /textContent = item\.title/);
});

test("publisher article image lookups use a Chrome-compatible session when available", () => {
  assert.match(feedBuilder, /from curl_cffi import requests as browser_requests/);
  assert.match(feedBuilder, /impersonate="chrome"/);
  assert.match(feedBuilder, /browser_requests\.get\(/);
  assert.match(feedBuilder, /response\.raise_for_status\(\)/);
});

test("news images use publisher RSS thumbnails and direct publisher metadata", () => {
  assert.match(feedBuilder, /Bing News - أخبار مصر/);
  assert.match(feedBuilder, /Bing News - سعر الذهب في مصر/);
  assert.match(feedBuilder, /Bing News - سعر الدولار في مصر/);
  assert.match(feedBuilder, /Bing News - أخبار الرياضة/);
  assert.match(feedBuilder, /resolve_bing_news_url/);
  assert.match(feedBuilder, /parse_qs\(parsed.query\)/);
  assert.match(feedBuilder, /child_by_local_name\(entry, "source"\)/);
  assert.match(feedBuilder, /namespaced News:Image/);
  assert.match(feedBuilder, /Bing\x27s News:Image element stores the thumbnail URL as text/);
  assert.match(feedBuilder, /clean\(node\.text or ""\)/);
  assert.match(feedBuilder, /image_from_entry/);
  assert.match(feedBuilder, /def image_from_article/);
  assert.match(feedBuilder, /PublisherImageParser/);
  assert.match(feedBuilder, /og:image/);
  assert.match(feedBuilder, /MAX_DIRECT_ARTICLE_IMAGE_LOOKUPS = 50/);
  assert.match(feedBuilder, /attach_publisher_images\(select_items\(collected\)\)/);
  assert.match(feedBuilder, /MEDIA/);
  assert.match(feedBuilder, /image_url/);
  assert.match(feedBuilder, /curl_cffi/);
  assert.match(js, /safePublisherUrl\(item\.image_url\)/);
  assert.match(js, /item\.image_source/);
  assert.match(js, /loading = "lazy"/);
  assert.match(css, /news-card-figure img/);
});

test("price sections do not fabricate values", () => {
  assert.match(html, /gold-21k-dealer-sells/);
  assert.match(html, /usd-dealer-sells/);
  assert.match(html, /data-filter="arab-currencies"/);
  assert.match(html, /data-topic="arab-currencies"/);
  assert.match(html, /id="arab-currency-prices"/);
  assert.match(html, /أسعار العملات العربية مقابل الجنيه/);
  assert.match(html, /أخبار العملات العربية/);
  assert.match(html, /صور الأخبار التي يوفرها الناشرون الأصليون/);
  assert.match(js, /safePublisherUrl\(item\.image_url\)/);
  assert.match(js, /category=currencies/);
  assert.match(js, /renderArabCurrencyPrices/);
  assert.match(js, /directions\.buy\.best/);
  assert.match(js, /directions\.sell\.best/);
  assert.match(js, /freshness\.stale === false/);
  assert.match(js, /غير متاح حاليًا/);
  assert.match(html, /getdaleelak\.com\/ar\/api/);
  assert.match(html, /الأسعار استرشادية/);
  assert.match(html, /https:\/\/marsadaldahab\.com\//);
  assert.match(html, /https:\/\/www\.arabfinance\.com\/en\/home\/prices/);
  assert.match(html, /https:\/\/www\.cbe\.org\.eg\/en\/economic-research\/statistics\/exchange-rates/);
  assert.match(js, /gold: "الذهب", dollar: "الدولار"/);
  assert.match(js, /love: "الحب والعلاقات"/);
  assert.match(js, /https:\/\/getdaleelak\.com\/api\/v1\/feed\.json/);
  assert.match(js, /gold-21k/);
  assert.match(js, /usd-dealer-buys/);
  assert.match(js, /freshness\.state === "fresh"/);
  assert.match(js, /مصدر البيع:/);
  assert.match(js, /لا يوجد تحديث حديث مؤكد من المصدر/);
  assert.match(js, /لا توجد بيانات لهذا العيار من المصدر حاليًا/);
  assert.match(js, /setPrice\(prefix \+ "-dealer-sells", usable\(sell\) \? sell\.value : null/);
  assert.match(js, /setPrice\(prefix \+ "-dealer-buys", usable\(buy\) \? buy\.value : null/);
  assert.match(js, /news-secondary-grid \[data-category\]/);
  assert.match(feedBuilder, /Google News - أسعار الذهب في مصر/);
  assert.match(feedBuilder, /Google News - سعر الدولار في مصر/);
  assert.match(feedBuilder, /Google News - العلاقات الزوجية/);
  assert.match(feedBuilder, /Google News - الحب والزواج/);
  assert.match(feedBuilder, /Google News - العلاقات الأسرية/);
  assert.match(feedBuilder, /MAX_ITEMS = 100/);
  assert.match(feedBuilder, /Google News - أخبار العالم/);
  assert.match(feedBuilder, /Google News - أخبار الريال السعودي/);
  assert.match(feedBuilder, /Google News - أخبار الدرهم الإماراتي/);
  assert.match(feedBuilder, /Google News - أخبار الدينار والعملات العربية/);
  assert.match(feedBuilder, /Google News - قرارات البنوك المركزية العربية/);
  assert.doesNotMatch(html, /عيار 21.{0,30}\d{3}/);
  assert.doesNotMatch(html, /الدولار.{0,30}\d{2}\.\d{2}/);
});

test("search filters the loaded publisher-attributed news without pretending to search the whole web", () => {
  assert.match(js, /let activeQuery = ""/);
  assert.match(js, /applyCardVisibility\(\)/);
  assert.match(js, /card\.textContent\.toLocaleLowerCase\("ar"\)/);
  assert.match(js, /نتائج البحث داخل موجز أخبار GAMGAM/);
  assert.match(js, /البحث الشامل في مواقع الإنترنت لم يُربط بعد/);
  assert.match(js, /addEventListener\("submit"/);
  assert.match(js, /searchInput\.addEventListener\("input"/);
  assert.doesNotMatch(js, /تم استلام عبارة البحث\. ربط مزود نتائج البحث/);
});

test("Arabic bank buy/sell labels follow the provider's documented directions", () => {
  assert.match(js, /const bankSellsToYou = asset[\s\S]*directions\.sell[\s\S]*directions\.sell\.best/);
  assert.match(js, /const bankBuysFromYou = asset[\s\S]*directions\.buy[\s\S]*directions\.buy\.best/);
  assert.match(js, /بيع البنك لك: .*bankSellsToYou/);
  assert.match(js, /شراء البنك منك: .*bankBuysFromYou/);
});

test("news builder corrects obvious sports stories and removes exact cross-feed headline duplicates", () => {
  assert.match(feedBuilder, /def classify_story_category\(/);
  assert.match(feedBuilder, /return "sports"/);
  assert.match(feedBuilder, /def normalized_title_key\(/);
  assert.match(feedBuilder, /seen_titles = set\(\)/);
  assert.match(feedBuilder, /title_key in seen_titles/);
});

test("category filtering updates visibility and accessible pressed state", () => {
  assert.match(js, /card\.hidden = !matchesCategory \|\| !matchesQuery/);
  assert.match(js, /setAttribute\("aria-pressed"/);
});

test("eight application entry points remain represented", () => {
  for (const name of ["Search", "Help", "Share", "Video", "AI", "Account", "Play", "Mail"]) {
    assert.ok(html.includes(name), "missing app entry: " + name);
  }
  assert.match(html, /قريبًا/);
  assert.match(html, /href="help\//);
});


test("Main portal links to the independent GAMGAM Play route", () => {
  assert.match(html, /تطبيقات GAMGAM/);
  assert.ok(html.includes('href="mail/"'));
  assert.ok(html.includes('href="play/"'));
});


test("Main portal can use the owned Search API when explicitly configured and otherwise keeps local-news fallback", () => {
  assert.match(html, /name="gamgam-search-api" content=""/);
  assert.match(html, /id="web-search-results"/);
  assert.match(js, /function searchApiEndpoint\(\)/);
  assert.match(js, /new URL\("\/v1\/search", base\)/);
  assert.match(js, /method: "POST"/);
  assert.match(js, /cache: "no-store"/);
  assert.match(js, /JSON\.stringify\(\{ query, page, limit: 10 \}\)/);
  assert.match(js, /link\.rel = "noopener noreferrer"/);
  assert.match(js, /link\.textContent = item\.title/);
  assert.match(js, /searchApiEndpoint\(\)\)/);
  assert.match(js, /البحث الشامل في مواقع الإنترنت لم يُربط بعد/);
});
