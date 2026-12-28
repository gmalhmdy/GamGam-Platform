"use strict";

const { tokenizeSearchText } = require("./arabic");

const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 20;
const MAX_QUERY_LENGTH = 160;
const MAX_QUERY_TERMS = 8;
const LANGUAGE_TAG = /^[a-z]{2,3}(?:-[A-Z]{2})?$/;

class SearchInputError extends Error {}

function parseSearchInput(input = {}) {
  const rawQuery = String(input.query ?? "");
  if (!rawQuery.trim() || rawQuery.length > MAX_QUERY_LENGTH) {
    throw new SearchInputError("query-required-or-too-long");
  }
  const terms = [...new Set(tokenizeSearchText(rawQuery))];
  if (!terms.length || terms.length > MAX_QUERY_TERMS || terms.some(term => term.length > 64)) {
    throw new SearchInputError("query-term-count-out-of-range");
  }

  const language = input.language == null || input.language === ""
    ? null
    : String(input.language);
  if (language && !LANGUAGE_TAG.test(language)) {
    throw new SearchInputError("invalid-language-filter");
  }

  const page = input.page == null ? 1 : Number(input.page);
  const limit = input.limit == null ? DEFAULT_LIMIT : Number(input.limit);
  if (!Number.isSafeInteger(page) || page < 1 || page > 1000) {
    throw new SearchInputError("invalid-page");
  }
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > MAX_LIMIT) {
    throw new SearchInputError("invalid-limit");
  }
  return Object.freeze({
    query: rawQuery.trim(),
    terms: Object.freeze(terms),
    language,
    page,
    limit,
    offset: (page - 1) * limit
  });
}

function createSearchQueryService(db) {
  if (!db || typeof db.prepare !== "function") {
    throw new TypeError("d1-search-query-database-required");
  }

  async function search(input) {
    const parsed = parseSearchInput(input);
    const placeholders = parsed.terms.map(() => "?").join(", ");
    const languageClause = parsed.language ? " AND p.language = ?" : "";
    const filterValues = parsed.language
      ? [...parsed.terms, parsed.language]
      : [...parsed.terms];

    const rowsSql = `
      SELECT
        p.canonical_url AS url,
        p.title AS title,
        p.publisher AS publisher,
        p.source_id AS sourceId,
        p.language AS language,
        p.excerpt AS excerpt,
        p.crawled_at_ms AS crawledAtMs,
        p.indexed_at_ms AS indexedAtMs,
        COUNT(DISTINCT t.term) AS matchedTerms,
        SUM(CASE WHEN t.field = 'title' THEN 8 ELSE 2 END * t.frequency) AS score
      FROM gamgam_search_pages p
      INNER JOIN gamgam_search_terms t ON t.page_id = p.page_id
      WHERE p.status = 'active'
        AND t.term IN (${placeholders})${languageClause}
      GROUP BY p.page_id
      HAVING COUNT(DISTINCT t.term) > 0
      ORDER BY matchedTerms DESC, score DESC, p.crawled_at_ms DESC, p.canonical_url ASC
      LIMIT ? OFFSET ?
    `;
    const countSql = `
      SELECT COUNT(*) AS total FROM (
        SELECT p.page_id
        FROM gamgam_search_pages p
        INNER JOIN gamgam_search_terms t ON t.page_id = p.page_id
        WHERE p.status = 'active'
          AND t.term IN (${placeholders})${languageClause}
        GROUP BY p.page_id
        HAVING COUNT(DISTINCT t.term) > 0
      ) matched
    `;

    const [rowResult, countResult] = await Promise.all([
      db.prepare(rowsSql).bind(...filterValues, parsed.limit, parsed.offset).all(),
      db.prepare(countSql).bind(...filterValues).first()
    ]);
    const results = (rowResult && rowResult.results || []).map(row => ({
      url: row.url,
      title: row.title,
      publisher: row.publisher,
      sourceId: row.sourceId,
      language: row.language,
      excerpt: row.excerpt,
      crawledAt: new Date(row.crawledAtMs).toISOString(),
      indexedAt: new Date(row.indexedAtMs).toISOString(),
      matchedTerms: Number(row.matchedTerms),
      score: Number(row.score)
    }));
    const total = Number(countResult && countResult.total || 0);
    return Object.freeze({
      query: parsed.query,
      page: parsed.page,
      limit: parsed.limit,
      total,
      hasMore: parsed.offset + results.length < total,
      results: Object.freeze(results)
    });
  }

  return Object.freeze({ search });
}

module.exports = {
  createSearchQueryService,
  parseSearchInput,
  SearchInputError,
  DEFAULT_LIMIT,
  MAX_LIMIT,
  MAX_QUERY_LENGTH,
  MAX_QUERY_TERMS
};
