"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const source = fs.readFileSync(
  path.join(__dirname, "../../apps/gamgam-play/app.js"),
  "utf8"
);
const start = source.indexOf("function verifiedReleaseInstallers(entry) {");
const end = source.indexOf("\nfunction createIcon(entry)", start);
assert.notEqual(start, -1, "release validator must exist");
assert.notEqual(end, -1, "release validator boundary must exist");
const validatorSource = source.slice(start, end) +
  "\nglobalThis.verifyReleaseInstallers = verifiedReleaseInstallers;";
const context = vm.createContext({ URL });
vm.runInContext(validatorSource, context);
const verify = (entry) => Array.from(context.verifyReleaseInstallers(entry));

const validInstaller = (overrides = {}) => ({
  status: "published",
  verificationStatus: "verified",
  sha256: "a".repeat(64),
  sizeBytes: 1024,
  platform: "android",
  version: "1.2.3",
  tag: "v1.2.3",
  fileName: "nakla release.apk",
  sourceRepository: "gmalhmdy/Naklaplatfrom",
  downloadUrl: "https://github.com/gmalhmdy/Naklaplatfrom/releases/download/v1.2.3/nakla%20release.apk",
  releaseUrl: "https://github.com/gmalhmdy/Naklaplatfrom/releases/tag/v1.2.3",
  ...overrides
});

test("accepts a complete GitHub Release asset with an encoded filename", () => {
  const accepted = verify({
    publisher: "GAMGAM / JAMALCO",
    installers: [validInstaller()]
  });
  assert.equal(accepted.length, 1);
  assert.equal(accepted[0].fileName, "nakla release.apk");
});

test("rejects draft or unverified release metadata", () => {
  for (const overrides of [
    { status: "draft" },
    { verificationStatus: "pending" },
    { sha256: "not-a-checksum" },
    { sizeBytes: 0 },
    { sizeBytes: 2 * 1024 * 1024 * 1024 },
    { platform: "web" }
  ]) {
    assert.deepEqual(
      verify({ publisher: "GAMGAM / JAMALCO", installers: [validInstaller(overrides)] }),
      [],
      JSON.stringify(overrides)
    );
  }
});

test("rejects URLs outside github.com and repository or tag mismatches", () => {
  for (const overrides of [
    { downloadUrl: "https://example.com/gmalhmdy/Naklaplatfrom/releases/download/v1.2.3/nakla%20release.apk" },
    { releaseUrl: "https://github.com/other/repo/releases/tag/v1.2.3" },
    { downloadUrl: "https://github.com/gmalhmdy/OtherRepo/releases/download/v1.2.3/nakla%20release.apk" },
    { downloadUrl: "https://github.com/gmalhmdy/Naklaplatfrom/releases/download/v9.9.9/nakla%20release.apk" },
    { releaseUrl: "https://github.com/gmalhmdy/Naklaplatfrom/releases/tag/v9.9.9" }
  ]) {
    assert.deepEqual(
      verify({ publisher: "GAMGAM / JAMALCO", installers: [validInstaller(overrides)] }),
      [],
      JSON.stringify(overrides)
    );
  }
});

test("rejects mismatched asset names and malformed encoded filenames", () => {
  for (const overrides of [
    { fileName: "another.apk" },
    { downloadUrl: "https://github.com/gmalhmdy/Naklaplatfrom/releases/download/v1.2.3/bad%ZZ.apk" }
  ]) {
    assert.deepEqual(
      verify({ publisher: "GAMGAM / JAMALCO", installers: [validInstaller(overrides)] }),
      [],
      JSON.stringify(overrides)
    );
  }
});

test("requires a redistribution permission reference for third-party apps", () => {
  const installer = validInstaller();
  assert.deepEqual(
    verify({ publisher: "External Publisher", installers: [installer] }),
    []
  );
  assert.equal(
    verify({
      publisher: "External Publisher",
      installers: [{ ...installer, redistributionPermissionReference: "https://publisher.example/permission" }]
    }).length,
    1
  );
});

test("does not advertise malformed installer collections", () => {
  assert.deepEqual(verify({ publisher: "GAMGAM / JAMALCO", installers: "not-an-array" }), []);
  assert.deepEqual(verify({ publisher: "GAMGAM / JAMALCO", installers: [] }), []);
});
