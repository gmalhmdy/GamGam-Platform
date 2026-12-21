-- Shared, durable per-host pacing for GAMGAM Search workers.
-- Apply only to a dedicated GAMGAM Search D1 database after review.
CREATE TABLE IF NOT EXISTS gamgam_search_host_crawl_budgets (
  host TEXT PRIMARY KEY NOT NULL,
  next_allowed_at_ms INTEGER NOT NULL,
  last_started_at_ms INTEGER NOT NULL,
  last_operation_id TEXT NOT NULL,
  operation_request_count INTEGER NOT NULL DEFAULT 1,
  updated_at_ms INTEGER NOT NULL,
  CHECK (length(host) BETWEEN 1 AND 253),
  CHECK (next_allowed_at_ms >= 0),
  CHECK (last_started_at_ms >= 0),
  CHECK (operation_request_count BETWEEN 1 AND 8)
) WITHOUT ROWID;

CREATE INDEX IF NOT EXISTS idx_gamgam_search_host_budget_next
  ON gamgam_search_host_crawl_budgets(next_allowed_at_ms);
