"use strict";

const DEFAULT_THRESHOLDS = Object.freeze({
  staleWorkerMs: 5 * 60 * 1000,
  queuedBacklog: 500,
  deadLetterCount: 1,
  recentErrorWindowMs: 10 * 60 * 1000
});

function validateThresholds(input = {}) {
  const result = { ...DEFAULT_THRESHOLDS, ...input };
  for (const [key, value] of Object.entries(result)) {
    if (!Number.isSafeInteger(value) || value < 1 || value > 365 * 24 * 60 * 60 * 1000) {
      throw new RangeError("search-alert-threshold-invalid:" + key);
    }
  }
  return Object.freeze(result);
}

function evaluateSearchHealth(health, options = {}) {
  if (!health || typeof health !== "object" || !health.queue || typeof health.queue !== "object") {
    throw new TypeError("search-health-snapshot-required");
  }
  const now = options.now ?? Date.now();
  if (!Number.isSafeInteger(now) || now < 0) throw new RangeError("search-alert-clock-invalid");
  const thresholds = validateThresholds(options.thresholds);
  const alerts = [];
  const add = (code, severity, observed, threshold) => alerts.push(Object.freeze({ code, severity, observed, threshold }));

  if (health.status !== "ready" && health.status !== "paused") {
    add("crawler-control-state-invalid", "critical", "invalid", "ready-or-paused");
  }
  if (health.status === "ready") {
    if (!Number.isSafeInteger(health.lastEventAtMs) || health.lastEventAtMs < 0 ||
        now - health.lastEventAtMs > thresholds.staleWorkerMs) {
      add("worker-heartbeat-stale", "critical",
        Number.isSafeInteger(health.lastEventAtMs) ? Math.max(0, now - health.lastEventAtMs) : null,
        thresholds.staleWorkerMs);
    }
  }

  for (const key of ["queued", "leased", "dead", "completed"]) {
    if (!Number.isSafeInteger(health.queue[key]) || health.queue[key] < 0) {
      add("queue-metric-invalid:" + key, "critical", null, "non-negative-integer");
    }
  }
  if (Number.isSafeInteger(health.queue.queued) && health.queue.queued >= thresholds.queuedBacklog) {
    add("queue-backlog-high", "warning", health.queue.queued, thresholds.queuedBacklog);
  }
  if (Number.isSafeInteger(health.queue.dead) && health.queue.dead >= thresholds.deadLetterCount) {
    add("dead-letter-present", "warning", health.queue.dead, thresholds.deadLetterCount);
  }
  if (Number.isSafeInteger(health.lastErrorAtMs) && health.lastErrorAtMs >= 0 &&
      now >= health.lastErrorAtMs && now - health.lastErrorAtMs <= thresholds.recentErrorWindowMs) {
    add("recent-worker-error", "error", now - health.lastErrorAtMs, thresholds.recentErrorWindowMs);
  }

  return Object.freeze({
    status: alerts.some(item => item.severity === "critical") ? "critical" :
      alerts.length ? "attention" : "healthy",
    alerts: Object.freeze(alerts)
  });
}

module.exports = { DEFAULT_THRESHOLDS, validateThresholds, evaluateSearchHealth };
