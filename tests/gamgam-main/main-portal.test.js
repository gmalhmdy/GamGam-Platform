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
  assert.match(html, /id="news-grid"/);
  assert.match(html, /id="search-form"/);
  assert.match(css, /@media/);
});

test("all six requested categories have a separately filterable entry", () => {
  for (const category of categories) {
    assert.match(html, new RegExp('data-topic="' + category + '"'));
    assert.match(html, new RegExp('data-filter="' + category + '"'));
  }
  for (const category of ["gold", "dollar", "love"]) {
    assert.match(html, new RegExp('data-category="' + category + '"'));
  }
  for (const category of ["egypt", "world", "accidents"]) {
    assert.ok(js.includes(category), "missing live feed category: " + category);
  }
  }
});

test("news loads on opening and only publisher links are rendered", () => {
  assert.match(html, /الأخبار المعروضة روابط وعناوين من ناشريها الأصليين/);
  assert.match(js, /fetch\("data\/news\.json"/);
  assert.match(js, /loadNews\(\);/);
  assert.match(js, /noopener noreferrer/);
  assert.match(js, /textContent = item\.title/);
});

test("price sections do not fabricate values", () => {
  assert.match(html, /لا نعرض سعرًا دون مصدر وتاريخ واضح/);
  assert.doesNotMatch(html, /عيار 21.{0,30}\d{3}/);
  assert.doesNotMatch(html, /الدولار.{0,30}\d{2}\.\d{2}/);
});

test("search submission still states that live search is not connected", () => {
  assert.match(js, /ربط مزود نتائج البحث/);
  assert.match(js, /addEventListener\("submit"/);
});

test("category filtering updates visibility and accessible pressed state", () => {
  assert.match(js, /card\.hidden = category !== "all"/);
  assert.match(js, /setAttribute\("aria-pressed"/);
});

test("six application entry points remain represented", () => {
  for (const name of ["Search", "Help", "Share", "Video", "AI", "Account"]) {
    assert.ok(html.includes(name), "missing app entry: " + name);
  }
  assert.match(html, /قيد البناء/);
  assert.match(html, /href="help\//);
});
