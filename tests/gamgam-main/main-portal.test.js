"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "../../apps/gamgam-main");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const js = fs.readFileSync(path.join(root, "app.js"), "utf8");
const css = fs.readFileSync(path.join(root, "styles.css"), "utf8");

const categories = ["egypt", "gold", "dollar", "world", "accidents", "love"];

test("portal opens on the news feed before discovery and search", () => {
  assert.match(html, /<html lang="ar" dir="rtl">/);
  assert.ok(html.indexOf('id="news"') < html.indexOf('class="hero"'));
  assert.match(html, /id="search-form"/);
  assert.match(html, /id="site-search"/);
  assert.match(html, /id="news"/);
  assert.match(css, /@media/);
  assert.match(css, /max-width:760px/);
});

test("all six requested news categories have a visible, separately filterable slot", () => {
  for (const category of categories) {
    assert.match(html, new RegExp('data-topic="' + category + '"'));
    assert.match(html, new RegExp('data-filter="' + category + '"'));
    assert.match(html, new RegExp('data-category="' + category + '"'));
  }
});

test("the portal does not invent headlines, prices, rates, or publication times", () => {
  assert.match(html, /الأخبار المعروضة روابط وعناوين من ناشريها الأصليين/);
  assert.match(html, /لا توجد أسعار لحظية متصلة حاليًا/);
  assert.match(html, /id="news-status"/);
  assert.doesNotMatch(html, /عيار 21.{0,30}\d{3}/);
  assert.doesNotMatch(html, /الدولار.{0,30}\d{2}\.\d{2}/);
});

test("search submission explicitly reports that live search is not connected", () => {
  assert.match(js, /ربط مزود نتائج البحث/);\n  assert.match(js, /fetch\\("data\\/news\\.json"/);\n  assert.match(js, /loadNews\\(\\);/);
  assert.match(js, /addEventListener\("submit"/);
});

test("category filtering updates both visibility and accessible pressed state", () => {
  assert.match(js, /card\.hidden = category !== "all"/);
  assert.match(js, /setAttribute\("aria-pressed"/);
});

test("all six application entry points are represented without claiming unfinished apps exist", () => {
  for (const name of ["Search", "Help", "Share", "Video", "AI", "Account"]) {
    assert.ok(html.includes(name), "missing app entry: " + name);
  }
  assert.match(html, /قيد البناء/);
  assert.match(html, /href="help\//);
});
