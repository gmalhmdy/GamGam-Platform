-- Tighten SQLite TEXT primary keys to reject NULL explicitly.
-- Preserve existing queue/event rows and rebuild their lookup indexes.
CREATE TABLE gamgam_search_crawl_jobs_new (
  job_id TEXT PRIMARY KEY NOT NULL,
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
INSERT INTO gamgam_search_crawl_jobs_new (
  job_id, dedupe_key, host, url, status, attempts, max_attempts,
  available_at_ms, lease_until_ms, lease_token, last_error, created_at_ms, updated_at_ms
)
SELECT
  COALESCE(job_id, 'legacy-job-' || lower(hex(randomblob(16)))),
  dedupe_key, host, url, status, attempts, max_attempts,
  available_at_ms, lease_until_ms, lease_token, last_error, created_at_ms, updated_at_ms
FROM gamgam_search_crawl_jobs;
DROP TABLE gamgam_search_crawl_jobs;
ALTER TABLE gamgam_search_crawl_jobs_new RENAME TO gamgam_search_crawl_jobs;
CREATE INDEX idx_gamgam_search_jobs_ready
  ON gamgam_search_crawl_jobs(status, available_at_ms, created_at_ms);
CREATE INDEX idx_gamgam_search_jobs_host_status
  ON gamgam_search_crawl_jobs(host, status, available_at_ms);
CREATE INDEX idx_gamgam_search_jobs_expired_leases
  ON gamgam_search_crawl_jobs(status, lease_until_ms);

CREATE TABLE gamgam_search_worker_events_new (
  event_id TEXT PRIMARY KEY NOT NULL,
  event_type TEXT NOT NULL CHECK (event_type IN (
    'worker.started','worker.paused','worker.idle','worker.error',
    'job.claimed','job.completed','job.retry_scheduled','job.dead_lettered','job.released'
  )),
  severity TEXT NOT NULL CHECK (severity IN ('info','warning','error')),
  error_code TEXT,
  job_id TEXT,
  occurred_at_ms INTEGER NOT NULL,
  expires_at_ms INTEGER NOT NULL,
  CHECK (error_code IS NULL OR length(error_code) <= 96),
  CHECK (job_id IS NULL OR length(job_id) <= 128)
);
INSERT INTO gamgam_search_worker_events_new (
  event_id, event_type, severity, error_code, job_id, occurred_at_ms, expires_at_ms
)
SELECT
  COALESCE(event_id, 'legacy-event-' || lower(hex(randomblob(16)))),
  event_type, severity, error_code, job_id, occurred_at_ms, expires_at_ms
FROM gamgam_search_worker_events;
DROP TABLE gamgam_search_worker_events;
ALTER TABLE gamgam_search_worker_events_new RENAME TO gamgam_search_worker_events;
CREATE INDEX idx_gamgam_search_worker_events_time
  ON gamgam_search_worker_events(occurred_at_ms DESC);
CREATE INDEX idx_gamgam_search_worker_events_expiry
  ON gamgam_search_worker_events(expires_at_ms);
CREATE INDEX idx_gamgam_search_worker_events_errors
  ON gamgam_search_worker_events(severity, occurred_at_ms DESC);
