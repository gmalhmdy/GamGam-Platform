"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { createD1HostBudget, normalizeHost, CLAIM_SQL } = require("../src/d1-host-budget");

const source = {crawlIntervalSeconds:3600};
function fakeD1(results) {
  const calls=[];
  return {
    calls,
    prepare(sql) {
      assert.equal(sql,CLAIM_SQL);
      return { bind(...values) {
        return { async first() { calls.push(values); return results.shift() ?? null; } };
      }};
    }
  };
}

test("normalizes an approved HTTPS origin to its exact hostname", () => {
  assert.equal(normalizeHost("https://Example.COM/path"),"example.com");
  assert.equal(normalizeHost("EXAMPLE.com."),"example.com");
  assert.throws(()=>normalizeHost("http://example.com"),/must-use-https/);
  assert.throws(()=>normalizeHost("example.com:8443"),/invalid-host/);
});

test("D1 budget claim uses one conditional UPSERT and binds source and robots delays", async () => {
  const db=fakeD1([{host:"example.com",next_allowed_at_ms:3_700_000,operation_request_count:1}]);
  const consume=createD1HostBudget(db,{now:()=>100_000});
  assert.equal(await consume("example.com",source,{
    purpose:"robots",operationId:"crawl-1",crawlDelaySeconds:7
  }),true);
  assert.equal(db.calls.length,1);
  assert.deepEqual(db.calls[0],[
    "example.com",3_700_000,100_000,"crawl-1",100_000,6,100_000
  ]);
  assert.match(CLAIM_SQL,/ON CONFLICT\(host\) DO UPDATE/);
  assert.match(CLAIM_SQL,/RETURNING host/);
});

test("a denied atomic claim returns false without opening a request", async () => {
  const db=fakeD1([null]);
  const consume=createD1HostBudget(db,{now:()=>5000});
  assert.equal(await consume("example.com",source,{operationId:"crawl-2"}),false);
});

test("same operation can make a bounded robots/page/redirect request group", async () => {
  const db=fakeD1([
    {host:"example.com",operation_request_count:1},
    {host:"example.com",operation_request_count:2}
  ]);
  const consume=createD1HostBudget(db,{now:()=>10_000,maxRequestsPerOperation:2});
  const context={operationId:"single-crawl"};
  assert.equal(await consume("example.com",source,{...context,purpose:"robots"}),true);
  assert.equal(await consume("example.com",source,{...context,purpose:"page"}),true);
  assert.equal(db.calls[0][3],db.calls[1][3]);
  assert.equal(db.calls[1][5],2);
});

test("invalid source intervals, operation IDs, delays and clock values fail closed", async () => {
  const db=fakeD1([]);
  const consume=createD1HostBudget(db,{now:()=>1});
  await assert.rejects(consume("example.com",{crawlIntervalSeconds:1},{operationId:"x"}),/crawl-interval-required/);
  await assert.rejects(consume("example.com",source,{}),/operation-id-required/);
  await assert.rejects(consume("example.com",source,{operationId:"x",crawlDelaySeconds:86401}),/crawl-delay-out-of-range/);
  const badClock=createD1HostBudget(db,{now:()=>-1});
  await assert.rejects(badClock("example.com",source,{operationId:"x"}),/clock-value-invalid/);
});


test("D1 migration and atomic UPSERT work against SQLite semantics", async () => {
  const { DatabaseSync } = require("node:sqlite");
  const fs = require("node:fs");
  const path = require("node:path");
  const db = new DatabaseSync(":memory:");
  const migration = fs.readFileSync(path.join(__dirname,"../migrations/0001_host_crawl_budgets.sql"),"utf8");
  db.exec(migration);
  let clock = 1_000;
  const d1 = {
    prepare(sql) {
      return { bind(...values) {
        return { async first() {
          return db.prepare(sql).get(...values) || null;
        }};
      }};
    }
  };
  const consume = createD1HostBudget(d1,{now:()=>clock,maxRequestsPerOperation:2});
  assert.equal(await consume("example.com",source,{operationId:"operation-a",purpose:"robots"}),true);
  assert.equal(await consume("example.com",source,{operationId:"operation-a",purpose:"page"}),true);
  assert.equal(await consume("example.com",source,{operationId:"operation-b",purpose:"page"}),false);
  clock += 3_600_000;
  assert.equal(await consume("example.com",source,{operationId:"operation-b",purpose:"page"}),true);
  const row = db.prepare("SELECT host, next_allowed_at_ms, operation_request_count FROM gamgam_search_host_crawl_budgets WHERE host = ?").get("example.com");
  assert.equal(row.host,"example.com");
  assert.equal(row.next_allowed_at_ms,clock + 3_600_000);
  assert.equal(row.operation_request_count,1);
  db.close();
});
