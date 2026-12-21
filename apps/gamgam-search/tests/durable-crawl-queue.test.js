"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {DatabaseSync}=require("node:sqlite");
const {createD1CrawlerQueue}=require("../src/durable-crawl-queue");

function setup(enabled=true){
  const db=new DatabaseSync(":memory:");
  db.exec(fs.readFileSync(path.join(__dirname,"../migrations/0002_crawler_control_and_queue.sql"),"utf8"));
  if(enabled) db.prepare("UPDATE gamgam_search_crawler_control SET enabled=1,reason='test-enabled' WHERE singleton_id=1").run();
  let clock=10_000;
  let token=0;
  const queue=createD1CrawlerQueue({
    prepare(sql){return {
      async first(){return db.prepare(sql).get()||null;},
      bind(...values){return {
        async first(){return db.prepare(sql).get(...values)||null;},
        async run(){return db.prepare(sql).run(...values);}
      };}
    };}
  },{now:()=>clock,random:()=>0.5,leaseMs:2_000,baseDelayMs:100,maxDelayMs:1_000});
  return {db,queue,setClock(value){clock=value;},nextToken(){token++;}};
}

test("crawler control is seeded disabled and missing/invalid state fails closed",async()=>{
  const {db,queue}=setup(false);
  assert.deepEqual(await queue.readControl(),{enabled:false,reason:"disabled-by-default"});
  db.prepare("DELETE FROM gamgam_search_crawler_control").run();
  assert.deepEqual(await queue.readControl(),{enabled:false,reason:"control-missing-or-invalid"});
  db.close();
});

test("durable enqueue is idempotent by dedupe key",async()=>{
  const {db,queue}=setup();
  const first=await queue.enqueue({url:"https://example.com/a",dedupeKey:"publisher:a"});
  const second=await queue.enqueue({url:"https://example.com/a?tracking=1",dedupeKey:"publisher:a"});
  assert.equal(first.deduplicated,false);
  assert.equal(second.deduplicated,true);
  assert.equal(second.job_id,first.job_id);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM gamgam_search_crawl_jobs").get().n,1);
  await assert.rejects(queue.enqueue({url:"http://example.com",dedupeKey:"bad"}),/public-https/);
  db.close();
});

test("claim leases one durable job and a second worker cannot claim it",async()=>{
  const {db,queue}=setup();
  await queue.enqueue({url:"https://a.example/1",dedupeKey:"a1"});
  await queue.enqueue({url:"https://b.example/1",dedupeKey:"b1"});
  const first=await queue.claim();
  const second=await queue.claim();
  assert.ok(first.lease_token);
  assert.ok(second.lease_token);
  assert.notEqual(first.job_id,second.job_id);
  assert.equal(await queue.complete(first.job_id,"wrong-token"),false);
  assert.equal(await queue.complete(first.job_id,first.lease_token),true);
  db.close();
});

test("retry uses bounded exponential delay and dead-letters at max attempts",async()=>{
  const {db,queue,setClock}=setup();
  await queue.enqueue({url:"https://example.com/retry",dedupeKey:"retry",maxAttempts:2});
  const first=await queue.claim();
  const retried=await queue.retry(first,"network-timeout");
  assert.equal(retried.status,"queued");
  assert.equal(retried.available_at_ms,10_100);
  assert.equal(await queue.claim(),null);
  setClock(10_100);
  const second=await queue.claim();
  const dead=await queue.retry(second,"repeated-timeout");
  assert.equal(dead.status,"dead");
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM gamgam_search_crawl_jobs WHERE status='dead'").get().n,1);
  db.close();
});

test("expired leases are recovered and stale workers cannot complete reclaimed work",async()=>{
  const {db,queue,setClock}=setup();
  await queue.enqueue({url:"https://example.com/lease",dedupeKey:"lease",maxAttempts:3});
  const old=await queue.claim();
  setClock(12_001);
  const reclaimed=await queue.claim();
  assert.equal(reclaimed.job_id,old.job_id);
  assert.notEqual(reclaimed.lease_token,old.lease_token);
  assert.equal(await queue.complete(old.job_id,old.lease_token),false);
  db.close();
});

test("release returns paused work to the queue without consuming an attempt",async()=>{
  const {db,queue}=setup();
  await queue.enqueue({url:"https://example.com/paused",dedupeKey:"paused",maxAttempts:2});
  const leased=await queue.claim();
  const released=await queue.release(leased,"crawler-paused-before-processing");
  assert.equal(released.status,"queued");
  assert.equal(released.attempts,0);
  assert.equal(await queue.complete(leased.job_id,leased.lease_token),false);
  db.close();
});
