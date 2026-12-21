"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { evaluateSearchHealth, validateThresholds } = require("../src/search-alert-policy");

const base = {
  status: "ready",
  queue: { queued: 0, leased: 0, dead: 0, completed: 4 },
  lastEventAtMs: 99_000,
  lastErrorAtMs: null
};

test("healthy worker with fresh heartbeat produces no alerts", () => {
  assert.deepEqual(evaluateSearchHealth(base, { now: 100_000 }), { status: "healthy", alerts: [] });
});

test("stale heartbeat is critical only while crawler is enabled", () => {
  const stale = { ...base, lastEventAtMs: 1 };
  assert.equal(evaluateSearchHealth(stale, { now: 600_000 }).status, "critical");
  assert.equal(evaluateSearchHealth({ ...stale, status: "paused" }, { now: 600_000 }).status, "healthy");
});

test("backlog, dead letters, and recent errors produce separate alert codes", () => {
  const health = {
    ...base,
    queue: { queued: 600, leased: 2, dead: 3, completed: 4 },
    lastErrorAtMs: 95_000
  };
  const result = evaluateSearchHealth(health, { now: 100_000 });
  assert.equal(result.status, "attention");
  assert.deepEqual(result.alerts.map(item => item.code), [
    "queue-backlog-high", "dead-letter-present", "recent-worker-error"
  ]);
});

test("invalid snapshots and unsafe thresholds fail closed", () => {
  assert.throws(() => evaluateSearchHealth(null), /snapshot-required/);
  assert.throws(() => validateThresholds({ queuedBacklog: 0 }), /threshold-invalid/);
  const invalid = evaluateSearchHealth({ ...base, queue: { ...base.queue, queued: -1 } });\n  assert.equal(invalid.status, "critical");\n  assert.ok(invalid.alerts.some(item => item.code === "queue-metric-invalid:queued"));
});
