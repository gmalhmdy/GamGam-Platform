"use strict";

const { randomUUID } = require("node:crypto");

const CONTROL_SQL = "SELECT enabled, reason, updated_at_ms FROM gamgam_search_crawler_control WHERE singleton_id = 1";
const ENQUEUE_SQL = `
INSERT INTO gamgam_search_crawl_jobs
(job_id,dedupe_key,host,url,status,attempts,max_attempts,available_at_ms,created_at_ms,updated_at_ms)
VALUES (?,?,?,?, 'queued',0,?,?,?,?)
ON CONFLICT(dedupe_key) DO NOTHING
RETURNING job_id,dedupe_key,host,url,status,attempts,max_attempts,available_at_ms
`;
const CLAIM_SQL = `
UPDATE gamgam_search_crawl_jobs
SET status='leased', attempts=attempts+1, lease_token=?, lease_until_ms=?,
    updated_at_ms=?
WHERE job_id=(
  SELECT candidate.job_id
  FROM gamgam_search_crawl_jobs AS candidate
  WHERE candidate.status='queued' AND candidate.available_at_ms<=?
    AND candidate.attempts<candidate.max_attempts
  ORDER BY
    (SELECT COUNT(*) FROM gamgam_search_crawl_jobs AS active
      WHERE active.status='leased' AND active.host=candidate.host) ASC,
    candidate.available_at_ms ASC, candidate.created_at_ms ASC, candidate.job_id ASC
  LIMIT 1
)
AND status='queued'
RETURNING job_id,dedupe_key,host,url,status,attempts,max_attempts,available_at_ms,lease_token,lease_until_ms
`;
const REAP_SQL = `
UPDATE gamgam_search_crawl_jobs
SET status=CASE WHEN attempts>=max_attempts THEN 'dead' ELSE 'queued' END,
    available_at_ms=CASE WHEN attempts>=max_attempts THEN available_at_ms ELSE ? END,
    lease_token=NULL, lease_until_ms=NULL,
    last_error=COALESCE(last_error,'worker-lease-expired'), updated_at_ms=?
WHERE status='leased' AND lease_until_ms<=?
`;

function validateJob(input) {
  if (!input || typeof input !== "object") throw new TypeError("crawl-job-required");
  let url;
  try { url = new URL(input.url); } catch { throw new TypeError("crawl-job-url-invalid"); }
  if (url.protocol !== "https:" || url.username || url.password || !url.hostname) {
    throw new TypeError("crawl-job-url-must-be-public-https");
  }
  const dedupeKey = input.dedupeKey;
  if (typeof dedupeKey !== "string" || !dedupeKey.trim() || dedupeKey.length > 256) {
    throw new TypeError("crawl-job-dedupe-key-required");
  }
  const jobId = input.jobId || randomUUID();
  if (typeof jobId !== "string" || !jobId.trim() || jobId.length > 128) throw new TypeError("crawl-job-id-invalid");
  const maxAttempts = input.maxAttempts ?? 5;
  if (!Number.isInteger(maxAttempts) || maxAttempts < 1 || maxAttempts > 12) throw new RangeError("crawl-job-max-attempts-invalid");
  return { jobId, dedupeKey, host:url.hostname.toLowerCase(), url:url.toString(), maxAttempts };
}

function createD1CrawlerQueue(db, options = {}) {
  if (!db || typeof db.prepare !== "function") throw new TypeError("D1 database binding required");
  const now = options.now || Date.now;
  const random = options.random || Math.random;
  const leaseMs = options.leaseMs ?? 60_000;
  const baseDelayMs = options.baseDelayMs ?? 5_000;
  const maxDelayMs = options.maxDelayMs ?? 60 * 60 * 1000;
  if (![leaseMs,baseDelayMs,maxDelayMs].every(Number.isSafeInteger) || leaseMs < 1000 || baseDelayMs < 1 || maxDelayMs < baseDelayMs) {
    throw new RangeError("crawl-queue-timing-invalid");
  }

  async function readControl() {
    const row = await db.prepare(CONTROL_SQL).first();
    if (!row || (row.enabled !== 0 && row.enabled !== 1)) return Object.freeze({ enabled:false, reason:"control-missing-or-invalid" });
    return Object.freeze({ enabled:row.enabled === 1, reason:String(row.reason || (row.enabled ? "enabled" : "disabled")) });
  }

  async function enqueue(input) {
    const job = validateJob(input);
    const timestamp = now();
    if (!Number.isSafeInteger(timestamp) || timestamp < 0) throw new RangeError("clock-value-invalid");
    const inserted = await db.prepare(ENQUEUE_SQL).bind(
      job.jobId,job.dedupeKey,job.host,job.url,job.maxAttempts,timestamp,timestamp,timestamp
    ).first();
    if (inserted) return Object.freeze({ ...inserted, deduplicated:false });
    const existing = await db.prepare(
      "SELECT job_id,dedupe_key,host,url,status,attempts,max_attempts,available_at_ms FROM gamgam_search_crawl_jobs WHERE dedupe_key=?"
    ).bind(job.dedupeKey).first();
    if (!existing) throw new Error("crawl-job-enqueue-result-missing");
    return Object.freeze({ ...existing, deduplicated:true });
  }

  async function claim() {
    const timestamp = now();
    if (!Number.isSafeInteger(timestamp) || timestamp < 0) throw new RangeError("clock-value-invalid");
    await db.prepare(REAP_SQL).bind(timestamp,timestamp,timestamp).run();
    const token = randomUUID();
    const row = await db.prepare(CLAIM_SQL).bind(token,timestamp+leaseMs,timestamp,timestamp).first();
    return row ? Object.freeze(row) : null;
  }

  async function complete(jobId, leaseToken) {
    const result = await db.prepare(`
      UPDATE gamgam_search_crawl_jobs
      SET status='completed',lease_token=NULL,lease_until_ms=NULL,updated_at_ms=?
      WHERE job_id=? AND status='leased' AND lease_token=?
      RETURNING job_id
    `).bind(now(),jobId,leaseToken).first();
    return Boolean(result);
  }

  async function release(job, reason = "crawler-paused-before-processing") {
    const jobId = job && (job.jobId || job.job_id);
    const leaseToken = job && (job.leaseToken || job.lease_token);
    if (typeof jobId !== "string" || typeof leaseToken !== "string") throw new TypeError("leased-job-required");
    if (typeof reason !== "string" || !/^[a-z0-9][a-z0-9._:-]{0,95}$/i.test(reason)) throw new TypeError("crawl-release-reason-invalid");
    const timestamp = now();
    const result = await db.prepare(`
      UPDATE gamgam_search_crawl_jobs
      SET status='queued',attempts=CASE WHEN attempts>0 THEN attempts-1 ELSE 0 END,
          available_at_ms=?,lease_token=NULL,lease_until_ms=NULL,last_error=?,updated_at_ms=?
      WHERE job_id=? AND status='leased' AND lease_token=?
      RETURNING job_id,status,attempts
    `).bind(timestamp,reason,timestamp,jobId,leaseToken).first();
    return result ? Object.freeze(result) : null;
  }

  async function retry(job, errorCode) {
    const jobId = job && (job.jobId || job.job_id);
    const leaseToken = job && (job.leaseToken || job.lease_token);
    const attempts = job && job.attempts;
    const maxAttempts = job && (job.maxAttempts || job.max_attempts);
    if (typeof jobId !== "string" || typeof leaseToken !== "string") throw new TypeError("leased-job-required");
    if (typeof errorCode !== "string" || !errorCode.trim() || errorCode.length > 256) throw new TypeError("crawl-error-code-required");
    const timestamp = now();
    if (!Number.isInteger(attempts) || attempts < 1 || attempts > 12 || !Number.isInteger(maxAttempts) || maxAttempts < 1 || maxAttempts > 12) throw new RangeError("crawl-job-attempt-count-invalid");
    const dead = attempts >= maxAttempts;
    const exponential = Math.min(maxDelayMs,baseDelayMs * (2 ** Math.min(attempts-1,20)));
    const sample = random();
    if (typeof sample !== "number" || sample < 0 || sample >= 1) throw new RangeError("random-source-invalid");
    const delay = Math.min(maxDelayMs,Math.max(1,Math.round(exponential * (0.5 + sample))));
    const result = await db.prepare(`
      UPDATE gamgam_search_crawl_jobs
      SET status=?,available_at_ms=?,lease_token=NULL,lease_until_ms=NULL,last_error=?,updated_at_ms=?
      WHERE job_id=? AND status='leased' AND lease_token=?
      RETURNING job_id,status,available_at_ms,attempts
    `).bind(dead ? "dead" : "queued",timestamp+delay,errorCode,timestamp,jobId,leaseToken).first();
    return result ? Object.freeze(result) : null;
  }

  return Object.freeze({ readControl, enqueue, claim, complete, release, retry });
}

module.exports = { createD1CrawlerQueue, validateJob, CONTROL_SQL, ENQUEUE_SQL, CLAIM_SQL, REAP_SQL };
