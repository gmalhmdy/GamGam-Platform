const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const catalogPath = path.join(__dirname, "../../apps/gamgam-play/catalog.json");
const catalog = JSON.parse(fs.readFileSync(catalogPath, "utf8"));

test("catalog contains exactly the six GAMGAM apps listed by Play", () => {
  assert.equal(catalog.schemaVersion, 1);
  assert.equal(catalog.entries.length, 6);
  assert.deepEqual(
    catalog.entries.map((entry) => entry.id).sort(),
    [
      "gamgam-account",
      "gamgam-ai",
      "gamgam-help",
      "gamgam-search",
      "gamgam-share",
      "gamgam-video",
    ],
  );
});

test("every catalog entry has required factual metadata", () => {
  for (const entry of catalog.entries) {
    assert.ok(entry.name);
    assert.ok(entry.summary);
    assert.equal(entry.publisher, "GAMGAM / JAMALCO");
    assert.ok(["preview", "coming_soon", "available", "unavailable"].includes(entry.availability));
    assert.ok(Array.isArray(entry.destinations));
  }
});

test("unverified destinations can never be actionable", () => {
  for (const entry of catalog.entries) {
    for (const destination of entry.destinations) {
      if (destination.verificationStatus !== "verified") {
        assert.equal(destination.actionable, false, entry.id);
      }
    }
    if (entry.availability === "coming_soon") {
      assert.equal(entry.destinations.length, 0, entry.id);
    }
  }
});

test("catalog does not invent ratings, download counts, versions, or release dates", () => {
  for (const entry of catalog.entries) {
    assert.equal(Object.hasOwn(entry, "rating"), false);
    assert.equal(Object.hasOwn(entry, "downloadCount"), false);
    assert.equal(Object.hasOwn(entry, "version"), false);
    assert.equal(Object.hasOwn(entry, "releasedAt"), false);
  }
});
