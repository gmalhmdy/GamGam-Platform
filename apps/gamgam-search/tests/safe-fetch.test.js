"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { isPublicIp, resolvePublicDestination, robotsDirectives, fetchSafePage } = require("../src/safe-fetch");

const registry = { schemaVersion:1, sources:[{
  id:"sample-source", publisher:"Sample Publisher", host:"example.com", language:"en",
  permissionStatus:"approved", robotsStatus:"allowed", status:"enabled", crawlIntervalSeconds:3600
}] };
const options = {
  registry,
  resolver:async()=>[{address:"93.184.216.34",family:4}],
  consumeHostBudget:async()=>true
};

test("DNS policy rejects private, loopback, link-local, reserved, and documentation addresses", () => {
  for (const ip of ["0.1.2.3","10.0.0.1","100.64.0.1","127.0.0.1","169.254.1.1","172.16.0.1","192.168.1.1","198.18.0.1","192.0.2.1","203.0.113.1","224.0.0.1","255.255.255.255","::1","::","fc00::1","fe80::1","ff02::1","2001:db8::1","2002::1","3fff::1"]) {
    assert.equal(isPublicIp(ip),false,ip);
  }
  for (const ip of ["8.8.8.8","1.1.1.1","2606:4700:4700::1111"]) assert.equal(isPublicIp(ip),true,ip);
});

test("DNS resolution fails closed when any answer is not public", async () => {
  await assert.rejects(resolvePublicDestination("example.com",async()=>[
    {address:"93.184.216.34",family:4},{address:"127.0.0.1",family:4}
  ]),/dns-answer-not-public/);
  await assert.rejects(resolvePublicDestination("example.com",async()=>[]),/dns-no-addresses/);
});

test("approved fetch pins validated DNS and returns bounded HTML metadata", async () => {
  let pinned;
  const result = await fetchSafePage("https://example.com/page",{
    ...options,
    request:async(url,destination)=>{ pinned=destination; return {
      statusCode:200,headers:{"content-type":"text/html; charset=utf-8"},
      body:Buffer.from("<title>ok</title>")
    }; }
  });
  assert.equal(pinned.address,"93.184.216.34");
  assert.equal(result.url,"https://example.com/page");
  assert.equal(result.contentType,"text/html");
  assert.equal(result.bytes,17);
  assert.equal(result.noindex,false);
});

test("every redirect is revalidated and unapproved or unsafe destinations are rejected", async () => {
  let calls=0, lookups=0;
  await assert.rejects(fetchSafePage("https://example.com/start",{
    ...options,
    resolver:async host=>{lookups++; return [{address:"93.184.216.34",family:4}];},
    request:async()=>{calls++; return {statusCode:302,headers:{location:"https://127.0.0.1/admin"},body:Buffer.alloc(0)};}
  }),/source-not-approved/);
  assert.equal(calls,1);
  assert.equal(lookups,1);
  await assert.rejects(fetchSafePage("https://example.com/start",{
    ...options,
    request:async()=>({statusCode:302,headers:{location:"https://sub.example.com/page"},body:Buffer.alloc(0)})
  }),/source-not-approved/);
});

test("host budget is enforced before DNS/network access", async () => {
  let lookups=0, requests=0;
  await assert.rejects(fetchSafePage("https://example.com/",{
    ...options,
    consumeHostBudget:async()=>false,
    resolver:async()=>{lookups++;return [{address:"93.184.216.34",family:4}];},
    request:async()=>{requests++;return {};}
  }),/host-crawl-budget-exhausted/);
  assert.equal(lookups,0);
  assert.equal(requests,0);
});

test("page noindex and nofollow directives are detected", () => {
  assert.deepEqual(robotsDirectives({"x-robots-tag":"noindex, nofollow"},""),{noindex:true,nofollow:true});
  assert.deepEqual(robotsDirectives({},"<html><head><meta name=\"robots\" content=\"noindex, nofollow\"></head></html>"),{noindex:true,nofollow:true});
  assert.deepEqual(robotsDirectives({},"<html><head><meta name=\"description\" content=\"ok\"></head></html>"),{noindex:false,nofollow:false});
});

test("fetch rejects oversized responses, non-HTML, and excessive redirects", async () => {
  await assert.rejects(fetchSafePage("https://example.com/",{
    ...options,maxBytes:1,
    request:async()=>({statusCode:200,headers:{"content-type":"text/html"},body:Buffer.from("long")})
  }),/response-too-large/);
  await assert.rejects(fetchSafePage("https://example.com/",{
    ...options,
    request:async()=>({statusCode:200,headers:{"content-type":"application/json"},body:Buffer.from("{}")})
  }),/content-type-not-html/);
  await assert.rejects(fetchSafePage("https://example.com/",{
    ...options,maxRedirects:0,
    request:async()=>({statusCode:302,headers:{location:"/next"},body:Buffer.alloc(0)})
  }),/redirect-limit-exceeded/);
});
