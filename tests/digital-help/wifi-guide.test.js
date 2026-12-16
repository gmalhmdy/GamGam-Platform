const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.resolve(__dirname, "../..");
const source = fs.readFileSync(path.join(root, "apps/digital-help/wifi-guide.js"), "utf8");

test("canonical Wi-Fi guide initializes without browser modules or dependencies", () => {
  const window = {};
  vm.runInNewContext(source, { window });
  assert.equal(typeof window.GAMGAM_WIFI_GUIDE, "string");
  assert.match(window.GAMGAM_WIFI_GUIDE, /حل مشكلات اتصال Wi‑Fi/);
  assert.match(window.GAMGAM_WIFI_GUIDE, /متى تطلب المساعدة/);
});

test("every external guide link opens safely in a separate tab", () => {
  const window = {};
  vm.runInNewContext(source, { window });
  const anchors = [...window.GAMGAM_WIFI_GUIDE.matchAll(/<a\b[^>]*>/g)].map((match) => match[0]);
  assert.ok(anchors.length >= 3, "expected official support links");
  for (const anchor of anchors) {
    assert.match(anchor, /target="_blank"/);
    assert.match(anchor, /rel="noopener noreferrer"/);
    assert.match(anchor, /href="https:\/\//);
  }
});
