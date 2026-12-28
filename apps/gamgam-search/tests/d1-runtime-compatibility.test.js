"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { DatabaseSync } = require("node:sqlite");
const { createD1HostBudget } = require("../src/d1-host-budget");
const { createD1CrawlerQueue } = require("../src/durable-crawl-queue");
const { createD1SearchTelemetry } = require("../src/d1-search-telemetry");
const { runSearchWorkerOnce } = require("../src/search-worker");

const MIGRATIONS = [
  "0001_host_crawl_budgets.sql",
  "0002_crawler_control_and_queue.sql",
  "0003_search_worker_telemetry.sql",
  "0004_persistent_search_index.sql",
  "0005_explicit_text_primary_key_not_null.sql"
];

function createSQLiteD1Contract(db) {
  return Object.freeze({
    prepare(sql) {
      const statement = db.prepare(sql);
      return Object.freeze({
        bind(...values) {
          return Object.freeze({
            async first() {
              return statement.get(...values) || null;
            },
            async run() {
              return statement.run(...values);
            }
          });
        },
        async first() {
          return statement.get() || null;
        },
        async run() {
          return statement.run();
        }
      });
    }
  });
}

function setup() {
  const db = new DatabaseSync(":memory:");
  for (const file of MIGRATIONS) {
    db.exec(fs.readFileSync(path.join(__dirname, "../migrations", file), "utf8"));
  }
  let clock = 1_000_000;
  const d1 = createSQLiteD1Contract(db);
  const queue = createD1CrawlerQueue(d1, {
    now: () => clock,
    random: () => 0.5,
    leaseMs: 2_000,
    baseDelayMs: 100,
    maxDelayMs: 1_000
  });
  const telemetry = createD1SearchTelemetry(d1, {
    now: () => clock,
    retentionMs: 60_000
  });
  const hostBudget = createD1HostBudget(d1, {
    now: () => clock,
    maxRequestsPerOperation: 3
  });
  return {
    db, d1, queue, telemetry, hostBudget,
    setClock(value) { clock = value; },
    close() { db.close(); }
  };
}

test("migration 0005 preserves legacy rows that have NULL text primary keys", () => {
  const db = new DatabaseSync(":memory:");
  try {
    for (const file of MIGRATIONS.slice(0, 4)) {
      db.exec(fs.readFileSync(path.join(__dirname, "../migrations", file), "utf8"));
    }
    db.prepare(
      "INSERT INTO gamgam_search_crawl_jobs (job_id,dedupe_key,host,url,status,max_attempts,available_at_ms,created_at_ms,updated_at_ms) VALUES (NULL,'legacy-null-job','legacy.example','https://legacy.example/item','queued',3,1,1,1)"
    ).run();
    db.prepare(
      "INSERT INTO gamgam_search_worker_events (event_id,event_type,severity,occurred_at_ms,expires_at_ms) VALUES (NULL,'worker.started','info',1,2)"
    ).run();

    db.exec(fs.readFileSync(path.join(__dirname, "../migrations", "0005_explicit_text_primary_key_not_null.sql"), "utf8"));

    const job = db.prepare("SELECT job_id,dedupe_key,host FROM gamgam_search_crawl_jobs").get();
    const event = db.prepare("SELECT event_id,event_type,severity FROM gamgam_search_worker_events").get();
    assert.match(job.job_id, /^legacy-job-[a-f0-9]{32}$/);
    assert.equal(job.dedupe_key, "legacy-null-job");
    assert.equal(job.host, "legacy.example");
    assert.match(event.event_id, /^legacy-event-[a-f0-9]{32}$/);
    assert.equal(event.event_type, "worker.started");
    assert.equal(event.severity, "info");
    assert.equal(db.prepare("SELECT COUNT(*) AS count FROM gamgam_search_crawl_jobs").get().count, 1);
    assert.equal(db.prepare("SELECT COUNT(*) AS count FROM gamgam_search_worker_events").get().count, 1);
  } finally {
    db.close();
  }
});

test("all Search migrations apply in order and remain safe to reapply", () => {
  const { db, close } = setup();
  for (const file of MIGRATIONS) {
    db.exec(fs.readFileSync(path.join(__dirname, "../migrations", file), "utf8"));
  }
  assert.equal(db.prepare("SELECT COUNT(*) AS count FROM gamgam_search_crawler_control").get().count, 1);
  assert.equal(db.prepare("SELECT enabled FROM gamgam_search_crawler_control WHERE singleton_id=1").get().enabled, 0);
  assert.equal(db.prepare("SELECT COUNT(*) AS count FROM sqlite_master WHERE type='table' AND name LIKE 'gamgam_search_%'").get().count, 6);
  const jobsInfo = db.prepare("PRAGMA table_info(gamgam_search_crawl_jobs)").all();
  const eventsInfo = db.prepare("PRAGMA table_info(gamgam_search_worker_events)").all();
  assert.equal(jobsInfo.find(column => column.name === "job_id").notnull, 1);
  assert.equal(eventsInfo.find(column => column.name === "event_id").notnull, 1);
  assert.throws(() => db.prepare(
    "INSERT INTO gamgam_search_crawl_jobs (job_id,dedupe_key,host,url,status,max_attempts,available_at_ms,created_at_ms,updated_at_ms) VALUES (NULL,'null-job','example.com','https://example.com','queued',3,1,1,1)"
  ).run(), /NOT NULL/);
  assert.throws(() => db.prepare(
    "INSERT INTO gamgam_search_worker_events (event_id,event_type,severity,occurred_at_ms,expires_at_ms) VALUES (NULL,'worker.started','info',1,2)"
  ).run(), /NOT NULL/);
  close();
});

test("integrated SQLite contract covers disabled control, host budget, queue, worker and telemetry", async () => {
  const state = setup();
  const { db, queue, telemetry, hostBudget } = state;
  try {
    assert.deepEqual(await queue.readControl(), {
      enabled: false,
      reason: "disabled-by-default"
    });

    const queued = await queue.enqueue({
      url: "https://publisher.example/story/1",
      dedupeKey: "publisher.example:story-1"
    });
    assert.equal(queued.status, "queued");

    const paused = await runSearchWorkerOnce({
      queue,
      telemetry,
      processJob: async () => assert.fail("paused worker must not process")
    });
    assert.equal(paused.status, "paused");
    assert.equal((await telemetry.readHealth()).queue.queued, 1);

    db.prepare(
      "UPDATE gamgam_search_crawler_control SET enabled=1,reason='operator-test-enable',updated_at_ms=? WHERE singleton_id=1"
    ).run(1_000_000);

    const source = { crawlIntervalSeconds: 3_600 };
    let processCalls = 0;
    const result = await runSearchWorkerOnce({
      queue,
      telemetry,
      processJob: async job => {
        processCalls += 1;
        assert.equal(job.host, "publisher.example");
        assert.equal(await hostBudget("https://publisher.example/article", source, {
          operationId: "test-operation-1",
          crawlDelaySeconds: 30
        }), true);
        assert.equal(await hostBudget("publisher.example", source, {
          operationId: "test-operation-1"
        }), true);
      }
    });

    assert.equal(result.status, "completed");
    assert.equal(processCalls, 1);
    const health = await telemetry.readHealth();
    assert.equal(health.status, "ready");
    assert.deepEqual(health.queue, { queued: 0, leased: 0, dead: 0, completed: 1 });
    assert.ok(health.lastEventAtMs >= 1_000_000);

    const budget = db.prepare(
      "SELECT host, operation_request_count, next_allowed_at_ms FROM gamgam_search_host_crawl_budgets WHERE host=?"
    ).get("publisher.example");
    assert.equal(budget.operation_request_count, 2);
    assert.equal(budget.next_allowed_at_ms, 4_600_000);

    const events = db.prepare(
      "SELECT event_type FROM gamgam_search_worker_events ORDER BY occurred_at_ms, rowid"
    ).all().map(row => row.event_type);
    assert.ok(events.includes("worker.started"));
    assert.ok(events.includes("job.claimed"));
    assert.ok(events.includes("job.completed"));
  } finally {
    state.close();
  }
});

test("host budget blocks a different operation until the shared interval expires", async () => {
  const state = setup();
  try {
    const source = { crawlIntervalSeconds: 60 };
    assert.equal(await state.hostBudget("publisher.example", source, {
      operationId: "first-operation"
    }), true);
    assert.equal(await state.hostBudget("publisher.example", source, {
      operationId: "second-operation"
    }), false);
    state.setClock(1_060_000);
    assert.equal(await state.hostBudget("publisher.example", source, {
      operationId: "second-operation"
    }), true);
  } finally {
    state.close();
  }
});

test("queue lease compare-and-set rejects stale ownership after expiry and reclaim", async () => {
  const state = setup();
  try {
    await state.queue.enqueue({
      url: "https://publisher.example/story/2",
      dedupeKey: "publisher.example:story-2"
    });
    const oldLease = await state.queue.claim();
    assert.ok(oldLease);
    state.setClock(1_003_001);
    const newLease = await state.queue.claim();
    assert.ok(newLease);
    assert.equal(newLease.job_id, oldLease.job_id);
    assert.notEqual(newLease.lease_token, oldLease.lease_token);
    assert.equal(await state.queue.complete(oldLease.job_id, oldLease.lease_token), false);
    assert.equal(await state.queue.complete(newLease.job_id, newLease.lease_token), true);
  } finally {
    state.close();
  }
});
