"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const worker = require("../src/query-worker");

test("query Worker fails closed when the dedicated D1 binding is missing", async () => {
  const response = await worker.fetch(new Request("https://search.example/health"), {});
  assert.equal(response.status, 503);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.deepEqual(await response.json(), { error: "search-index-unavailable" });
});

test("query Worker exposes health only when the D1 binding responds", async () => {
  const db = {
    prepare(sql) {
      assert.equal(sql, "SELECT 1 AS ok");
      return { async first() { return { ok: 1 }; } };
    }
  };
  const response = await worker.fetch(new Request("https://search.example/health"), {
    GAMGAM_SEARCH_DB: db,
    ALLOWED_ORIGINS: "https://gamgam.com"
  });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    status: "ready",
    service: "gamgam-search-query"
  });
});

test("query Worker preserves exact-origin CORS rejection", async () => {
  const db = { prepare() { return { async first() { return { ok: 1 }; } }; } };
  const response = await worker.fetch(new Request("https://search.example/health", {
    headers: { origin: "https://attacker.example" }
  }), {
    GAMGAM_SEARCH_DB: db,
    ALLOWED_ORIGINS: "https://gamgam.com"
  });
  assert.equal(response.status, 403);
  assert.deepEqual(await response.json(), { error: "origin-not-allowed" });
});
