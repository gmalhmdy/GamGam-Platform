"use strict";

const MAX_OPERATION_ID_LENGTH = 128;
const CLAIM_SQL = `
INSERT INTO gamgam_search_host_crawl_budgets (
  host, next_allowed_at_ms, last_started_at_ms,
  last_operation_id, operation_request_count, updated_at_ms
) VALUES (?, ?, ?, ?, 1, ?)
ON CONFLICT(host) DO UPDATE SET
  next_allowed_at_ms = CASE
    WHEN gamgam_search_host_crawl_budgets.last_operation_id = excluded.last_operation_id
      THEN gamgam_search_host_crawl_budgets.next_allowed_at_ms
    ELSE excluded.next_allowed_at_ms
  END,
  last_started_at_ms = CASE
    WHEN gamgam_search_host_crawl_budgets.last_operation_id = excluded.last_operation_id
      THEN gamgam_search_host_crawl_budgets.last_started_at_ms
    ELSE excluded.last_started_at_ms
  END,
  operation_request_count = CASE
    WHEN gamgam_search_host_crawl_budgets.last_operation_id = excluded.last_operation_id
      THEN gamgam_search_host_crawl_budgets.operation_request_count + 1
    ELSE 1
  END,
  last_operation_id = excluded.last_operation_id,
  updated_at_ms = excluded.updated_at_ms
WHERE (
  gamgam_search_host_crawl_budgets.last_operation_id = excluded.last_operation_id
  AND gamgam_search_host_crawl_budgets.operation_request_count < ?
) OR gamgam_search_host_crawl_budgets.next_allowed_at_ms <= ?
RETURNING host, next_allowed_at_ms, operation_request_count
`;

function normalizeHost(value) {
  let host = value;
  if (typeof value !== "string" || !value.trim()) throw new TypeError("host-required");
  if (value.includes("://")) {
    const url = new URL(value);
    if (url.protocol !== "https:") throw new Error("host-url-must-use-https");
    host = url.hostname;
  }
  host = host.toLowerCase().replace(/\.$/u,"");
  if (!host || host.length > 253 || host.includes("/") || host.includes("@") || host.includes(":")) {
    throw new Error("invalid-host");
  }
  return host;
}

function createD1HostBudget(db, options = {}) {
  if (!db || typeof db.prepare !== "function") throw new TypeError("D1 database binding required");
  const now = options.now || Date.now;
  const minimumIntervalSeconds = options.minimumIntervalSeconds ?? 1;
  const maxRequestsPerOperation = options.maxRequestsPerOperation ?? 6;
  if (!Number.isInteger(minimumIntervalSeconds) || minimumIntervalSeconds < 0 || minimumIntervalSeconds > 86400) {
    throw new RangeError("minimum-interval-out-of-range");
  }
  if (!Number.isInteger(maxRequestsPerOperation) || maxRequestsPerOperation < 2 || maxRequestsPerOperation > 8) {
    throw new RangeError("max-requests-per-operation-out-of-range");
  }

  return async function consumeHostBudget(hostInput, source, context = {}) {
    const host = normalizeHost(hostInput);
    if (!source || typeof source !== "object" ||
        !Number.isInteger(source.crawlIntervalSeconds) ||
        source.crawlIntervalSeconds < 60 || source.crawlIntervalSeconds > 86400) {
      throw new TypeError("validated-source-crawl-interval-required");
    }
    const operationId = context.operationId;
    if (typeof operationId !== "string" || !operationId.trim() ||
        operationId.length > MAX_OPERATION_ID_LENGTH) {
      throw new TypeError("crawl-operation-id-required");
    }
    const robotsDelay = context.crawlDelaySeconds == null ? 0 : context.crawlDelaySeconds;
    if (typeof robotsDelay !== "number" || !Number.isFinite(robotsDelay) || robotsDelay < 0 || robotsDelay > 86400) {
      throw new RangeError("robots-crawl-delay-out-of-range");
    }
    const currentTime = now();
    if (!Number.isSafeInteger(currentTime) || currentTime < 0) throw new RangeError("clock-value-invalid");
    const delayMs = Math.ceil(Math.max(source.crawlIntervalSeconds, robotsDelay, minimumIntervalSeconds) * 1000);
    const nextAllowedAt = currentTime + delayMs;
    if (!Number.isSafeInteger(nextAllowedAt)) throw new RangeError("next-allowed-time-invalid");

    // A single conditional UPSERT is the atomic cross-worker claim. A bounded
    // number of requests may share one crawl operation (robots + page + redirects);
    // a different operation must wait until next_allowed_at_ms.
    const row = await db.prepare(CLAIM_SQL).bind(
      host, nextAllowedAt, currentTime, operationId, currentTime,
      maxRequestsPerOperation, currentTime
    ).first();
    return Boolean(row && row.host === host);
  };
}

module.exports = { createD1HostBudget, normalizeHost, CLAIM_SQL };
