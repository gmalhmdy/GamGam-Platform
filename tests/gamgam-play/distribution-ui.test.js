"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const appDir = path.join(__dirname, "../../apps/gamgam-play");
const config = JSON.parse(fs.readFileSync(path.join(appDir, "distribution-config.json"), "utf8"));
const script = fs.readFileSync(path.join(appDir, "app.js"), "utf8");
const adminHtml = fs.readFileSync(path.join(appDir, "admin/index.html"), "utf8");

test("installer distribution uses GitHub Releases without R2 or billing", () => {
  assert.equal(config.provider, "github-releases");
  assert.equal(config.enabled, true);
  assert.equal(config.publicDownloads, true);
  assert.equal(config.maxAssetBytes, 2147483647);
  assert.doesNotMatch(script, /distributionApiBase|distributionConfigResponse|r2Installers|PLAY_INSTALLERS/);
  assert.match(script, /verifiedReleaseInstallers/);
  assert.match(script, /release\.status !== "published"/);
  assert.match(script, /!release\.tag/);
  assert.match(script, /release\.verificationStatus !== "verified"/);
});

test("Play accepts only complete, published GitHub release assets under the file limit", () => {
  assert.match(script, /release\.sha256/);
  assert.match(script, /release\.sizeBytes/);
  assert.match(script, /2 \* 1024 \* 1024 \* 1024/);
  assert.match(script, /download\.hostname === "github\.com"/);
  assert.match(script, /releasePage\.hostname === "github\.com"/);
  assert.match(script, /downloadParts\[4\] === release\.tag && releaseParts\[4\] === release\.tag/);
  assert.match(script, /decodeURIComponent\(downloadParts\.slice\(5\)\.join\("\/"\)\) === release\.fileName/);
  assert.match(script, /release\.redistributionPermissionReference/);
  assert.match(script, /action\.rel = "noopener noreferrer"/);
});

test("the distribution guide does not request a token, card, or R2 connection", () => {
  assert.match(adminHtml, /GitHub Releases/);
  assert.match(adminHtml, /لا توجد خدمة تخزين مدفوعة/);
  assert.match(adminHtml, /redistributionPermissionReference/);
  assert.doesNotMatch(adminHtml, /id="token"|id="api"|PLAY_ADMIN_TOKEN|R2 Worker/);
  assert.doesNotMatch(adminHtml, /<script src="\.\/admin\.js"/);
});

test("no NAKLA installer is advertised until a real authorized release exists", () => {
  const previews = JSON.parse(fs.readFileSync(path.join(appDir, "preview-catalog.json"), "utf8"));
  const nakla = previews.entries.find((entry) => entry.id === "nakla");
  assert.ok(nakla);
  assert.deepEqual(nakla.installers, []);
  assert.equal(nakla.preview.type, "web");
  assert.equal(nakla.preview.verificationStatus, "declared_unverified");
});


test("multi-publisher catalog declares publisher class and exact link-only delivery rights", () => {
  const owned = JSON.parse(fs.readFileSync(path.join(appDir, "catalog.json"), "utf8"));
  const external = JSON.parse(fs.readFileSync(path.join(appDir, "store-catalog.json"), "utf8"));
  const previews = JSON.parse(fs.readFileSync(path.join(appDir, "preview-catalog.json"), "utf8"));
  for (const entry of owned.entries) {
    assert.equal(entry.publisherClass, "jamalco_owned", entry.id);
  }
  for (const entry of external.entries) {
    assert.equal(entry.publisherClass, "official_link_only", entry.id);
    assert.equal(entry.deliveryMode, "official_download_page", entry.id);
    assert.equal(entry.licenseStatus, "not_assessed", entry.id);
    assert.equal(entry.redistributionPermission, "not_granted", entry.id);
    for (const destination of entry.officialDownloads || []) assert.equal(destination.deliveryMode, "official_store", entry.id);
  }
  for (const entry of previews.entries) {
    assert.equal(entry.publisherClass, "official_link_only", entry.id);
    assert.equal(entry.redistributionPermission, "not_granted", entry.id);
  }
  assert.match(script, /publisherClassLabels/);
  assert.match(script, /ترخيص إعادة التوزيع غير معتمد/);
});
