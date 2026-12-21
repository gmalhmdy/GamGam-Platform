CREATE TABLE IF NOT EXISTS gamgam_search_crawler_control (
  singleton_id INTEGER PRIMARY KEY CHECK (singleton_id = 1),
  enabled INTEGER NOT NULL CHECK (enabled IN (0, 1)),
  updated_at_ms INTEGER NOT NULL,
  reason TEXT NOT NULL
);
INSERT OR IGNORE INTO gamgam_search_crawler_control
  (singleton_id, enabled, updated_at_ms, reason)
VALUES (1, 0, 0, 'disabled-by-default');

CREATE TABLE IF NOT EXISTS gamgam_search_crawl_jobs (
  job_id TEXT PRIMARY KEY,
  dedupe_key TEXT NOT NULL UNIQUE,
  host TEXT NOT NULL,
  url TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('queued', 'leased', 'completed', 'dead')),
  attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  max_attempts INTEGER NOT NULL CHECK (max_attempts BETWEEN 1 AND 12),
  available_at_ms INTEGER NOT NULL,
  lease_until_ms INTEGER,
  lease_token TEXT,
  last_error TEXT,
  created_at_ms INTEGER NOT NULL,
  updated_at_ms INTEGER NOT NULL,
  CHECK (
    (status = 'leased' AND lease_until_ms IS NOT NULL AND lease_token IS NOT NULL)
    OR
    (status <> 'leased' AND lease_until_ms IS NULL AND lease_token IS NULL)
  )
);
CREATE INDEX IF NOT EXISTS idx_gamgam_search_jobs_ready
  ON gamgam_search_crawl_jobs(status, available_at_ms, created_at_ms);
CREATE INDEX IF NOT EXISTS idx_gamgam_search_jobs_host_status
  ON gamgam_search_crawl_jobs(host, status, available_at_ms);
CREATE INDEX IF NOT EXISTS idx_gamgam_search_jobs_expired_leases
  ON gamgam_search_crawl_jobs(status, lease_until_ms);
