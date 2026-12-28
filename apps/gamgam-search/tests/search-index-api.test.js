"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { DatabaseSync } = require("node:sqlite");
const { createD1SearchIndex } = require("../src/d1-search-index");
const { createSearchQueryService } = require("../src/search-query");
const { createSearchApi } = require("../src/search-api");

const MIGRATION = `
CREATE TABLE gamgam_search_pages (
  page_id TEXT PRIMARY KEY NOT NULL,
  canonical_url TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  publisher TEXT NOT NULL,
  source_id TEXT NOT NULL,
  language TEXT NOT NULL,
  excerpt TEXT,
  crawled_at_ms INTEGER NOT NULL,
  indexed_at_ms INTEGER NOT NULL,
  updated_at_ms INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'removed'))
);
CREATE INDEX idx_gamgam_search_pages_status_language_date
  ON gamgam_search_pages(status, language, crawled_at_ms DESC);
CREATE TABLE gamgam_search_terms (
  page_id TEXT NOT NULL,
  term TEXT NOT NULL,
  field TEXT NOT NULL CHECK (field IN ('title', 'excerpt')),
  frequency INTEGER NOT NULL,
  PRIMARY KEY (page_id, term, field),
  FOREIGN KEY (page_id) REFERENCES gamgam_search_pages(page_id) ON DELETE CASCADE
) WITHOUT ROWID;
CREATE INDEX idx_gamgam_search_terms_term_page ON gamgam_search_terms(term, page_id);
`;

function createD1(db) {
  return {
    prepare(sql) {
      return {
        bind(...values) {
          const statement = db.prepare(sql);
          return {
            async first() { return statement.get(...values) || null; },
            async all() { return { results: statement.all(...values) }; },
            async run() { return statement.run(...values); }
          };
        },
        async first() { return db.prepare(sql).get() || null; },
        async all() { return { results: db.prepare(sql).all() }; },
        async run() { return db.prepare(sql).run(); }
      };
    },
    async batch(statements) {
      db.exec("BEGIN");
      try {
        const results = statements.map(statement => statement.run());
        db.exec("COMMIT");
        return results;
      } catch (error) {
        db.exec("ROLLBACK");
        throw error;
      }
    }
  };
}

function setup() {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec(MIGRATION);
  const db = createD1(sqlite);
  let now = Date.parse("2026-12-27T12:00:00.000Z");
  const index = createD1SearchIndex(db, { now: () => now });
  return {
    sqlite, db, index,
    setNow(value) { now = value; },
    close() { sqlite.close(); }
  };
}

function record(overrides = {}) {
  return {
    sourceId: "sample-publisher",
    publisher: "ناشر تجريبي",
    language: "ar",
    url: "https://publisher.example/story/1?utm_source=test",
    title: "إطلاق محرك البحث العربي الجديد",
    excerpt: "محرك بحث مستقل يخدم المستخدمين باللغة العربية.",
    crawledAt: "2026-12-27T11:00:00.000Z",
    indexedAt: "2026-12-27T11:05:00.000Z",
    ...overrides
  };
}

test("D1 index upserts canonical pages and replaces stale terms atomically", async () => {
  const state = setup();
  try {
    const first = await state.index.upsert(record());
    assert.equal(first.status, "indexed");
    assert.equal(first.canonicalUrl, "https://publisher.example/story/1");
    assert.ok(first.termRows > 0);

    let count = state.sqlite.prepare("SELECT COUNT(*) AS n FROM gamgam_search_pages").get().n;
    assert.equal(count, 1);

    await state.index.upsert(record({
      title: "تحديث قاعدة البيانات",
      excerpt: "فهرسة دائمة للمحتوى العام.",
      indexedAt: "2026-12-27T11:10:00.000Z"
    }));
    count = state.sqlite.prepare("SELECT COUNT(*) AS n FROM gamgam_search_pages").get().n;
    assert.equal(count, 1);
    assert.equal(state.sqlite.prepare("SELECT title FROM gamgam_search_pages").get().title, "تحديث قاعدة البيانات");
    assert.equal(state.sqlite.prepare("SELECT COUNT(*) AS n FROM gamgam_search_terms WHERE term='اطلاق'").get().n, 0);
    assert.ok(state.sqlite.prepare("SELECT COUNT(*) AS n FROM gamgam_search_terms WHERE term='تحديث'").get().n > 0);
  } finally {
    state.close();
  }
});

test("query service performs Arabic-aware all-term matching, ranking, language filtering and pagination", async () => {
  const state = setup();
  try {
    await state.index.upsert(record());
    await state.index.upsert(record({
      sourceId: "second-publisher",
      publisher: "Publisher Two",
      language: "en",
      url: "https://second.example/search",
      title: "Independent search engine",
      excerpt: "A multilingual search service."
    }));
    await state.index.upsert(record({
      sourceId: "third-publisher",
      publisher: "ناشر ثالث",
      url: "https://third.example/story",
      title: "محرك بحث عربي",
      excerpt: "نتائج بحث للمحتوى العربي."
    }));

    const service = createSearchQueryService(state.db);
    const arabic = await service.search({ query: "إطلاق محرك البحث", language: "ar", limit: 1 });
    assert.equal(arabic.total, 2);
    assert.equal(arabic.results.length, 1);
    assert.equal(arabic.results[0].publisher, "ناشر تجريبي");
    assert.equal(arabic.results[0].matchedTerms, 3);
    assert.equal(arabic.hasMore, true);

    const partial = await service.search({ query: "إطلاق غيرموجود", language: "ar" });
    assert.equal(partial.total, 1);
    assert.equal(partial.results[0].matchedTerms, 1);

    const english = await service.search({ query: "independent search", language: "en" });
    assert.equal(english.total, 1);
    assert.equal(english.results[0].url, "https://second.example/search");

    const paged = await service.search({ query: "محرك بحث", page: 1, limit: 1 });
    assert.equal(paged.total, 2);
    assert.equal(paged.results.length, 1);
    assert.equal(paged.hasMore, true);
    const next = await service.search({ query: "محرك بحث", page: 2, limit: 1 });
    assert.equal(next.results.length, 1);
    assert.notEqual(next.results[0].url, paged.results[0].url);
  } finally {
    state.close();
  }
});

test("query service rejects empty, oversized, excessive-term and invalid pagination inputs", async () => {
  const state = setup();
  try {
    const service = createSearchQueryService(state.db);
    await assert.rejects(service.search({ query: "   " }), /query-required/);
    await assert.rejects(service.search({ query: "a ".repeat(90) }), /too-long/);
    await assert.rejects(service.search({ query: "one two three four five six seven eight nine" }), /term-count/);
    await assert.rejects(service.search({ query: "test", page: 0 }), /invalid-page/);
    await assert.rejects(service.search({ query: "test", limit: 21 }), /invalid-limit/);
    await assert.rejects(service.search({ query: "test", language: "invalid-tag" }), /language/);
  } finally {
    state.close();
  }
});

test("removing a page or source removes its terms and prevents stale results", async () => {
  const state = setup();
  try {
    await state.index.upsert(record());
    await state.index.upsert(record({
      sourceId: "second-source",
      publisher: "Second",
      url: "https://second.example/story",
      title: "محرك بحث آخر"
    }));
    const service = createSearchQueryService(state.db);
    assert.equal((await service.search({ query: "محرك بحث" })).total, 2);

    await state.index.remove("https://publisher.example/story/1#fragment");
    const remaining = await service.search({ query: "اطلاق محرك" });
    assert.equal(remaining.total, 1);
    assert.equal(remaining.results[0].matchedTerms, 1);

    const removed = await state.index.removeSource("second-source");
    assert.equal(removed.removed, 1);
    assert.equal((await service.search({ query: "محرك بحث" })).total, 0);
  } finally {
    state.close();
  }
});

test("HTTP API exposes health and bounded search, denies unknown origins and sets no-store", async () => {
  const state = setup();
  try {
    await state.index.upsert(record());
    const api = createSearchApi({
      db: state.db,
      allowedOrigins: ["https://gamgam.com", "https://www.gamgam.com"]
    });

    const health = await api.fetch(new Request("https://search.gamgam.com/health"));
    assert.equal(health.status, 200);
    assert.equal((await health.json()).status, "ready");

    const denied = await api.fetch(new Request("https://search.gamgam.com/v1/search?q=محرك", {
      headers: { origin: "https://evil.example" }
    }));
    assert.equal(denied.status, 403);

    const response = await api.fetch(new Request(
      "https://search.gamgam.com/v1/search",
      {
        method: "POST",
        headers: { origin: "https://gamgam.com", "content-type": "application/json" },
        body: JSON.stringify({ query: "إطلاق محرك", language: "ar" })
      }
    ));
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.equal(response.headers.get("access-control-allow-origin"), "https://gamgam.com");
    const body = await response.json();
    assert.equal(body.status, "ok");
    assert.equal(body.total, 1);
    assert.equal(body.results[0].publisher, "ناشر تجريبي");

    const invalid = await api.fetch(new Request("https://search.gamgam.com/v1/search", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ query: "" })
    }));
    assert.equal(invalid.status, 400);

    const preflight = await api.fetch(new Request("https://search.gamgam.com/v1/search", {
      method: "OPTIONS",
      headers: { origin: "https://gamgam.com" }
    }));
    assert.equal(preflight.status, 204);
    assert.equal(preflight.headers.get("access-control-allow-methods"), "POST, OPTIONS");
  } finally {
    state.close();
  }
});
