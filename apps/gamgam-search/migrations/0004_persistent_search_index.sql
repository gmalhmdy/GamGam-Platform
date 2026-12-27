-- GAMGAM-owned public web discovery index.
-- This schema stores bounded metadata and permitted excerpts only; never private product data.
CREATE TABLE IF NOT EXISTS gamgam_search_pages (
  page_id TEXT PRIMARY KEY NOT NULL,
  canonical_url TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 300),
  publisher TEXT NOT NULL CHECK (length(publisher) BETWEEN 1 AND 160),
  source_id TEXT NOT NULL CHECK (length(source_id) BETWEEN 1 AND 96),
  language TEXT NOT NULL CHECK (length(language) BETWEEN 2 AND 8),
  excerpt TEXT CHECK (excerpt IS NULL OR length(excerpt) <= 280),
  crawled_at_ms INTEGER NOT NULL CHECK (crawled_at_ms >= 0),
  indexed_at_ms INTEGER NOT NULL CHECK (indexed_at_ms >= 0),
  updated_at_ms INTEGER NOT NULL CHECK (updated_at_ms >= 0),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'removed'))
);

CREATE INDEX IF NOT EXISTS idx_gamgam_search_pages_status_language_date
  ON gamgam_search_pages(status, language, crawled_at_ms DESC);

CREATE INDEX IF NOT EXISTS idx_gamgam_search_pages_source_status
  ON gamgam_search_pages(source_id, status);

-- One row per normalized term and searchable field; no full page body is retained.
CREATE TABLE IF NOT EXISTS gamgam_search_terms (
  page_id TEXT NOT NULL,
  term TEXT NOT NULL CHECK (length(term) BETWEEN 1 AND 64),
  field TEXT NOT NULL CHECK (field IN ('title', 'excerpt')),
  frequency INTEGER NOT NULL CHECK (frequency BETWEEN 1 AND 100),
  PRIMARY KEY (page_id, term, field),
  FOREIGN KEY (page_id) REFERENCES gamgam_search_pages(page_id) ON DELETE CASCADE
) WITHOUT ROWID;

CREATE INDEX IF NOT EXISTS idx_gamgam_search_terms_term_page
  ON gamgam_search_terms(term, page_id);
