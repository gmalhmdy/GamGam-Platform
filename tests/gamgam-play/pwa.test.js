const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const appDir = path.join(__dirname, "../../apps/gamgam-play");
const html = fs.readFileSync(path.join(appDir, "index.html"), "utf8");
const manifest = JSON.parse(fs.readFileSync(path.join(appDir, "manifest.webmanifest"), "utf8"));
const worker = fs.readFileSync(path.join(appDir, "sw.js"), "utf8");
const installer = fs.readFileSync(path.join(appDir, "pwa.js"), "utf8");

test("GAMGAM Play has a standalone Arabic install manifest scoped to its own route", () => {
  assert.equal(manifest.name, "GAMGAM Play — متجر التطبيقات والألعاب");
  assert.equal(manifest.lang, "ar");
  assert.equal(manifest.dir, "rtl");
  assert.equal(manifest.display, "standalone");
  assert.equal(manifest.start_url, "./");
  assert.equal(manifest.scope, "./");
  assert.ok(manifest.icons.some((icon) => icon.src === "icon.svg"));
  assert.match(html, /rel="manifest" href="manifest\.webmanifest"/);
});

test("Play exposes an explicit install control and registers its own service worker", () => {
  assert.match(html, /id="install-app"/);
  assert.match(html, /id="install-status"/);
  assert.match(html, /pwa\.js/);
  assert.match(installer, /beforeinstallprompt/);
  assert.match(installer, /navigator\.serviceWorker\.register\("\.\/sw\.js"/);
  assert.match(installer, /appinstalled/);
});

test("Play offline worker caches only its own app shell and never intercepts other origins", () => {
  for (const asset of ["./index.html", "./app.js", "./catalog.json", "./store-catalog.json", "./preview-catalog.json", "./distribution-config.json", "./admin/index.html", "./admin/admin.js", "./manifest.webmanifest"]) {
    assert.ok(worker.includes(asset), asset);
  }
  assert.match(worker, /url\.origin !== self\.location\.origin/);
  assert.match(worker, /request\.method !== "GET"/);
  assert.match(worker, /request\.mode === "navigate" \|\| isCatalog/);
});
