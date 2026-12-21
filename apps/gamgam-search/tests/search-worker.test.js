"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { DatabaseSync } = require("node:sqlite");
const { createD1CrawlerQueue } = require("../src/durable-crawl-queue");
const { createD1SearchTelemetry } = require("../src/d1-search-telemetry");
const { runSearchWorkerOnce } = require("../src/search-worker");

function setup(enabled = true) {
  const db = new DatabaseSync(":memory:");
  for (const file of ["0002_crawler_control_and_queue.sql", "0003_search_worker_telemetry.sql"]) {
    db.exec(fs.readFileSync(path.join(__dirname, "../migrations", file), "utf8"));
  }
  if (enabled) db.prepare("UPDATE gamgam_search_crawler_control SET enabled=1,reason='test-enabled' WHERE singleton_id=1").run();
  let clock = 20_000;
  const d1 = {
    prepare(sql) {
      return {
        async first() { return db.prepare(sql).get() || null; },
        bind(...values) {
          return {
            async first() { return db.prepare(sql).get(...values) || null; },
            async run() { return db.prepare(sql).run(...values); }
          };
        }
      };
    }
  };
  const queue = createD1CrawlerQueue(d1, {
    now: () => clock, random: () => 0.5, leaseMs: 2_000, baseDelayMs: 100, maxDelayMs: 1_000
  });
  const telemetry = createD1SearchTelemetry(d1, { now: () => clock, retentionMs: 60_000 });
  return { db, d1, queue, telemetry, setClock(value) { clock = value; } };
}

test("worker stays paused and does not claim work while emergency control is disabled", async () => {
  const { db, queue, telemetry } = setup(false);
  await queue.enqueue({ url: "https://example.com/a", dedupeKey: "paused-a" });
  const result = await runSearchWorkerOnce({ queue, telemetry, processJob: async () => assert.fail("must not process") });
  assert.equal(result.status, "paused");
  assert.equal(db.prepare("SELECT status FROM gamgam_search_crawl_jobs").get().status, "queued");
  const health = await telemetry.readHealth();
  assert.equal(health.status, "paused");
  assert.equal(health.queue.queued, 1);
  db.close();
});

test("worker completes one leased job and persists health events", async () => {
  const { db, queue, telemetry } = setup();
  await queue.enqueue({ url: "https://example.com/a", dedupeKey: "success-a" });
  let processed = 0;
  const result = await runSearchWorkerOnce({ queue, telemetry, processJob: async job => { processed++; assert.equal(job.host, "example.com"); } });
  assert.equal(result.status, "completed");
  assert.equal(processed, 1);
  const health = await telemetry.readHealth();
  assert.equal(health.queue.completed, 1);
  assert.equal(health.queue.queued, 0);
  assert.ok(health.lastEventAtMs);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM gamgam_search_worker_events WHERE event_type='job.completed'").get().n, 1);
  db.close();
});

test("worker retries safely and stores only a bounded error code, never raw error text", async () => {
  const { db, queue, telemetry } = setup();
  await queue.enqueue({ url: "https://example.com/private?token=secret", dedupeKey: "retry-a", maxAttempts: 2 });
  const result = await runSearchWorkerOnce({
    queue, telemetry,
    processJob: async () => { const error = new Error("https://example.com/private?token=secret"); throw error; }
  });
  assert.equal(result.status, "retry");
  const event = db.prepare("SELECT error_code FROM gamgam_search_worker_events WHERE event_type='job.retry_scheduled'").get();
  assert.equal(event.error_code, "job-processing-failed");
  assert.equal(JSON.stringify(db.prepare("SELECT * FROM gamgam_search_worker_events").all()).includes("secret"), false);
  db.close();
});

test("worker releases a claimed job without consuming an attempt if the kill switch changes", async () => {
  const { db, queue, telemetry } = setup();
  await queue.enqueue({ url: "https://example.com/a", dedupeKey: "pause-after-claim" });
  let reads = 0;
  const guardedQueue = {
    ...queue,
    readControl: async () => (++reads === 1 ? queue.readControl() : { enabled: false, reason: "operator-stop" })
  };
  let processed = false;
  const result = await runSearchWorkerOnce({ queue: guardedQueue, telemetry, processJob: async () => { processed = true; } });
  const row = db.prepare("SELECT status,attempts,lease_token FROM gamgam_search_crawl_jobs").get();
  assert.equal(result.status, "paused");
  assert.equal(processed, false);
  assert.equal(row.status, "queued");
  assert.equal(row.attempts, 0);
  assert.equal(row.lease_token, null);
  db.close();
});

test("telemetry rejects arbitrary event types and redacts invalid codes", async () => {
  const { db, telemetry } = setup();
  await assert.rejects(telemetry.record({ type: "raw.log", code: "anything" }), /event-type-invalid/);
  await telemetry.record({ type: "worker.error", severity: "error", code: "https://secret.example/?key=1" });
  const row = db.prepare("SELECT error_code FROM gamgam_search_worker_events").get();
  assert.equal(row.error_code, "redacted-error");
  db.close();
});

test("telemetry expires old events and health summarizes queue state", async () => {
  const { db, telemetry, setClock } = setup();
  await telemetry.record({ type: "worker.started" });
  setClock(80_001);
  assert.equal(await telemetry.pruneExpired(), 1);
  assert.equal((await telemetry.readHealth()).lastEventAtMs, null);
  db.close();
});

test("telemetry failure after lease causes retry, not a stranded lease", async () => {
  const { db, queue, telemetry } = setup();
  await queue.enqueue({ url: "https://example.com/a", dedupeKey: "telemetry-claim-failure", maxAttempts: 2 });
  const wrapped = { record: async event => {
    if (event.type === "job.claimed") throw new Error("storage unavailable");
    return telemetry.record(event);
  }};
  let ran = false;
  const result = await runSearchWorkerOnce({ queue, telemetry: wrapped, processJob: async () => { ran = true; } });
  const row = db.prepare("SELECT status,attempts,lease_token FROM gamgam_search_crawl_jobs").get();
  assert.equal(result.status, "retry");
  assert.equal(ran, false);
  assert.equal(row.status, "queued");
  assert.equal(row.lease_token, null);
  db.close();
});

test("completion telemetry outage does not retry already completed work", async () => {
  const { db, queue, telemetry } = setup();
  await queue.enqueue({ url: "https://example.com/a", dedupeKey: "telemetry-complete-failure" });
  const wrapped = { record: async event => {
    if (event.type === "job.completed") throw new Error("storage unavailable");
    return telemetry.record(event);
  }};
  const result = await runSearchWorkerOnce({ queue, telemetry: wrapped, processJob: async () => {} });
  const row = db.prepare("SELECT status FROM gamgam_search_crawl_jobs").get();
  assert.equal(result.status, "completed");
  assert.equal(result.telemetry, "degraded");
  assert.equal(row.status, "completed");
  db.close();
});
