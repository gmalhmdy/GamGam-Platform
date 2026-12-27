"use strict";

const { createIndexRecord } = require("./index-record");
const { tokenizeSearchText } = require("./arabic");

const MAX_TERMS_PER_FIELD = 100;
const MAX_TERM_LENGTH = 64;

function countTerms(value) {
  const counts = new Map();
  for (const token of tokenizeSearchText(value)) {
    if (!token || token.length > MAX_TERM_LENGTH) continue;
    counts.set(token, Math.min(MAX_TERMS_PER_FIELD, (counts.get(token) || 0) + 1));
  }
  return counts;
}

function buildTermRows(record) {
  const rows = [];
  for (const [field, value] of [["title", record.title], ["excerpt", record.excerpt || ""]]) {
    for (const [term, frequency] of countTerms(value)) {
      rows.push({ term, field, frequency });
    }
  }
  if (!rows.some(row => row.field === "title")) {
    throw new TypeError("index-title-must-contain-searchable-text");
  }
  return rows;
}

function createD1SearchIndex(db, options = {}) {
  if (!db || typeof db.prepare !== "function" || typeof db.batch !== "function") {
    throw new TypeError("d1-search-index-database-required");
  }
  const now = typeof options.now === "function" ? options.now : Date.now;

  async function upsert(input) {
    const record = createIndexRecord(input);
    const terms = buildTermRows(record);
    const crawledAtMs = Date.parse(record.crawledAt);
    const indexedAtMs = Date.parse(record.indexedAt);
    const updatedAtMs = now();
    const statements = [
      db.prepare(`
        INSERT INTO gamgam_search_pages
          (page_id, canonical_url, title, publisher, source_id, language, excerpt,
           crawled_at_ms, indexed_at_ms, updated_at_ms, status)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active')
        ON CONFLICT(canonical_url) DO UPDATE SET
          page_id = excluded.page_id,
          title = excluded.title,
          publisher = excluded.publisher,
          source_id = excluded.source_id,
          language = excluded.language,
          excerpt = excluded.excerpt,
          crawled_at_ms = excluded.crawled_at_ms,
          indexed_at_ms = excluded.indexed_at_ms,
          updated_at_ms = excluded.updated_at_ms,
          status = 'active'
      `).bind(
        record.canonicalUrl, record.canonicalUrl, record.title, record.publisher,
        record.sourceId, record.language, record.excerpt, crawledAtMs,
        indexedAtMs, updatedAtMs
      ),
      db.prepare("DELETE FROM gamgam_search_terms WHERE page_id = ?").bind(record.canonicalUrl),
      ...terms.map(row => db.prepare(`
        INSERT INTO gamgam_search_terms (page_id, term, field, frequency)
        VALUES (?, ?, ?, ?)
      `).bind(record.canonicalUrl, row.term, row.field, row.frequency))
    ];
    await db.batch(statements);
    return Object.freeze({
      pageId: record.canonicalUrl,
      canonicalUrl: record.canonicalUrl,
      termRows: terms.length,
      status: "indexed"
    });
  }

  async function remove(canonicalUrl) {
    const record = createIndexRecord({
      sourceId: "removal-check",
      publisher: "Removal",
      language: "en",
      url: canonicalUrl,
      title: "Removal check",
      crawledAt: new Date(0).toISOString(),
      indexedAt: new Date(0).toISOString()
    });
    await db.batch([
      db.prepare("DELETE FROM gamgam_search_terms WHERE page_id = ?").bind(record.canonicalUrl),
      db.prepare("DELETE FROM gamgam_search_pages WHERE canonical_url = ?").bind(record.canonicalUrl)
    ]);
    return Object.freeze({ canonicalUrl: record.canonicalUrl, status: "removed" });
  }

  async function removeSource(sourceId) {
    if (typeof sourceId !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(sourceId)) {
      throw new TypeError("valid-source-id-required");
    }
    const rows = await db.prepare(
      "SELECT page_id FROM gamgam_search_pages WHERE source_id = ?"
    ).bind(sourceId).all();
    const ids = (rows && rows.results || []).map(row => row.page_id);
    if (!ids.length) return Object.freeze({ sourceId, removed: 0 });
    const statements = ids.flatMap(id => [
      db.prepare("DELETE FROM gamgam_search_terms WHERE page_id = ?").bind(id),
      db.prepare("DELETE FROM gamgam_search_pages WHERE page_id = ?").bind(id)
    ]);
    await db.batch(statements);
    return Object.freeze({ sourceId, removed: ids.length });
  }

  return Object.freeze({ upsert, remove, removeSource });
}

module.exports = { createD1SearchIndex, buildTermRows, countTerms };
