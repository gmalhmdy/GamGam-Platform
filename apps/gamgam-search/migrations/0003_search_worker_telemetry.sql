CREATE TABLE IF NOT EXISTS gamgam_search_worker_events (
  event_id TEXT PRIMARY KEY,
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
CREATE INDEX IF NOT EXISTS idx_gamgam_search_worker_events_time
  ON gamgam_search_worker_events(occurred_at_ms DESC);
CREATE INDEX IF NOT EXISTS idx_gamgam_search_worker_events_expiry
  ON gamgam_search_worker_events(expires_at_ms);
CREATE INDEX IF NOT EXISTS idx_gamgam_search_worker_events_errors
  ON gamgam_search_worker_events(severity, occurred_at_ms DESC);
