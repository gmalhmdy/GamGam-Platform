"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const appDir = path.join(__dirname, "../../apps/gamgam-play");
const config = JSON.parse(fs.readFileSync(path.join(appDir, "distribution-config.json"), "utf8"));
const script = fs.readFileSync(path.join(appDir, "app.js"), "utf8");
const admin = fs.readFileSync(path.join(appDir, "admin/admin.js"), "utf8");
const adminHtml = fs.readFileSync(path.join(appDir, "admin/index.html"), "utf8");

test("installer distribution remains disabled until the owner provisions the private R2 service", () => {
  assert.equal(config.enabled, false);
  assert.equal(config.apiBase, "");
  assert.match(script, /config\.enabled === true/);
});

test("Play exposes installer buttons only from the configured HTTPS distribution API origin", () => {
  assert.match(script, /entry\.r2Installers/);
  assert.match(script, /candidate\.protocol === "https:"/);
  assert.match(script, /candidate\.origin === new URL\(distributionApiBase\)\.origin/);
  assert.match(script, /SHA-256/);
  assert.match(script, /لم يُنفّذ فحص فيروسات تلقائي/);
});

test("admin token is entered at runtime and never persisted in browser storage", () => {
  assert.match(adminHtml, /type="password"/);
  assert.match(adminHtml, /noindex,nofollow/);
  assert.doesNotMatch(admin, /localStorage|sessionStorage|document\.cookie/);
  assert.match(admin, /authorization: "Bearer " \+ token\(\)/);
});

test("admin workflow separates app publication, draft upload, and release publication", () => {
  assert.match(admin, /\/publish/);
  assert.match(admin, /رفع الإصدار كمسودة/);
  assert.match(adminHtml, /نشر الإصدار بعد المراجعة/);
  assert.match(admin, /لم يُنفّذ/);
});
