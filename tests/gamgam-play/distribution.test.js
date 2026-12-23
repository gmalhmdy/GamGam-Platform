"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const playDir = path.join(__dirname, "../../apps/gamgam-play");
const previewPath = path.join(playDir, "preview-catalog.json");
const workerPath = path.join(playDir, "sw.js");
const appPath = path.join(playDir, "app.js");

test("NAKLA preview remains distinct from installers and third-party listings", () => {
  const preview = JSON.parse(fs.readFileSync(previewPath, "utf8"));
  const nakla = preview.entries.find((entry) => entry.id === "nakla");
  assert.ok(nakla, "NAKLA preview entry must exist");
  assert.equal(nakla.publisher, "NAKLA — نقلة (ناشر مستقل)");
  assert.equal(nakla.preview.type, "web");
  assert.equal(nakla.preview.verificationStatus, "declared_unverified");
  assert.deepEqual(nakla.installers, []);
  assert.equal(nakla.availability, "preview");
});

test("Play labels unverified web previews and does not create installer links for them", () => {
  const app = fs.readFileSync(appPath, "utf8");
  assert.match(app, /entry\.preview\?\.type === "web"/);
  assert.match(app, /declared_unverified/);
  assert.match(app, /لا يوجد ملف تثبيت موثّق/);
  assert.match(app, /if \(previewUrl\)/);
  assert.doesNotMatch(app, /تنزيل APK/);
});

test("offline app shell caches and refreshes all three catalog files", () => {
  const worker = fs.readFileSync(workerPath, "utf8");
  assert.match(worker, /gamgam-play-shell-v2/);
  assert.match(worker, /"\.\/preview-catalog\.json"/);
  assert.match(worker, /"\/preview-catalog\.json"/);
  assert.match(worker, /"\/catalog\.json"/);
  assert.match(worker, /"\/store-catalog\.json"/);
});

test("Pages build runs the GAMGAM Play test suite and ships every catalog", () => {
  const workflow = fs.readFileSync(
    path.join(__dirname, "../../.github/workflows/deploy-digital-help-preview.yml"),
    "utf8",
  );
  assert.match(workflow, /node --test tests\/gamgam-play\/\*\.test\.js/);
  for (const file of ["catalog.json", "store-catalog.json", "preview-catalog.json"]) {
    assert.ok(workflow.includes("_site/play/" + file), file);
  }
});
