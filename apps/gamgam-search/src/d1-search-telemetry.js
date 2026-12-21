"use strict";

const { randomUUID } = require("node:crypto");

const EVENT_TYPES = new Set([
  "worker.started", "worker.paused", "worker.idle", "worker.error",
  "job.claimed", "job.completed", "job.retry_scheduled", "job.dead_lettered",
  "job.released"
]);
const SEVERITIES = new Set(["info", "warning", "error"]);
const INSERT_EVENT_SQL = `
INSERT INTO gamgam_search_worker_events
(event_id,event_type,severity,error_code,job_id,occurred_at_ms,expires_at_ms)
VALUES (?,?,?,?,?,?,?)
`;

function safeCode(value, fallback = "unspecified") {
  if (typeof value !== "string") return fallback;
  const normalized = value.toLowerCase().trim();
  return /^[a-z0-9][a-z0-9._:-]{0,95}$/.test(normalized) ? normalized : fallback;
}

function createD1SearchTelemetry(db, options = {}) {
  if (!db || typeof db.prepare !== "function") throw new TypeError("D1 database binding required");
  const now = options.now || Date.now;
  const retentionMs = options.retentionMs ?? 30 * 24 * 60 * 60 * 1000;
  if (!Number.isSafeInteger(retentionMs) || retentionMs < 60_000 || retentionMs > 365 * 24 * 60 * 60 * 1000) {
    throw new RangeError("telemetry-retention-out-of-range");
  }

  async function record(event) {
    if (!event || typeof event !== "object" || !EVENT_TYPES.has(event.type)) {
      throw new TypeError("telemetry-event-type-invalid");
    }
    const severity = event.severity || "info";
    if (!SEVERITIES.has(severity)) throw new TypeError("telemetry-severity-invalid");
    const timestamp = now();
    if (!Number.isSafeInteger(timestamp) || timestamp < 0) throw new RangeError("telemetry-clock-invalid");
    const jobId = event.jobId == null ? null : event.jobId;
    if (jobId !== null && (typeof jobId !== "string" || !jobId.trim() || jobId.length > 128)) {
      throw new TypeError("telemetry-job-id-invalid");
    }
    const code = event.code == null ? null : safeCode(event.code, "redacted-error");
    const result = await db.prepare(INSERT_EVENT_SQL).bind(
      randomUUID(), event.type, severity, code, jobId, timestamp, timestamp + retentionMs
    ).run();
    return Object.freeze({ recorded: true, type: event.type, severity, code });
  }

  async function readHealth() {
    const row = await db.prepare(`
      SELECT
        (SELECT COUNT(*) FROM gamgam_search_crawl_jobs WHERE status='queued') AS queued,
        (SELECT COUNT(*) FROM gamgam_search_crawl_jobs WHERE status='leased') AS leased,
        (SELECT COUNT(*) FROM gamgam_search_crawl_jobs WHERE status='dead') AS dead,
        (SELECT COUNT(*) FROM gamgam_search_crawl_jobs WHERE status='completed') AS completed,
        (SELECT MAX(occurred_at_ms) FROM gamgam_search_worker_events) AS last_event_at_ms,
        (SELECT MAX(occurred_at_ms) FROM gamgam_search_worker_events WHERE severity='error') AS last_error_at_ms
    `).first();
    if (!row) throw new Error("telemetry-health-unavailable");
    const control = await db.prepare(
      "SELECT enabled,reason FROM gamgam_search_crawler_control WHERE singleton_id=1"
    ).first();
    return Object.freeze({
      status: control && control.enabled === 1 ? "ready" : "paused",
      controlReason: control && typeof control.reason === "string" ? safeCode(control.reason, "redacted-control-reason") : "control-missing-or-invalid",
      queue: Object.freeze({
        queued: Number(row.queued || 0), leased: Number(row.leased || 0),
        dead: Number(row.dead || 0), completed: Number(row.completed || 0)
      }),
      lastEventAtMs: row.last_event_at_ms == null ? null : Number(row.last_event_at_ms),
      lastErrorAtMs: row.last_error_at_ms == null ? null : Number(row.last_error_at_ms)
    });
  }

  async function pruneExpired() {
    const timestamp = now();
    if (!Number.isSafeInteger(timestamp) || timestamp < 0) throw new RangeError("telemetry-clock-invalid");
    const result = await db.prepare(
      "DELETE FROM gamgam_search_worker_events WHERE expires_at_ms <= ?"
    ).bind(timestamp).run();
    return Number(result.changes || 0);
  }

  return Object.freeze({ record, readHealth, pruneExpired });
}

module.exports = { createD1SearchTelemetry, safeCode, EVENT_TYPES, INSERT_EVENT_SQL };
