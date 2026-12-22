"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { fetchSafePage, isPublicIp, resolvePublicDestination, robotsDirectives, createPinnedLookup } = require("../src/safe-fetch");
const { parseRobotsTxt } = require("../src/robots-policy");

const source = {id:"approved-source",publisher:"Approved Publisher",host:"example.com",language:"en",permissionStatus:"approved",robotsStatus:"allowed",status:"enabled",crawlIntervalSeconds:3600};
const registry = {schemaVersion:1,sources:[source]};
const budget = async () => true;
const publicResolver = async () => [{address:"93.184.216.34",family:4}];
const htmlResponse = (body="<html><title>OK</title></html>",headers={}) => ({
  statusCode:200,headers:{"content-type":"text/html; charset=utf-8",...headers},body:Buffer.from(body)
});
const options = extra => ({registry,resolver:publicResolver,consumeHostBudget:budget,getCrawlerControl:async()=>({enabled:true,reason:"test-enabled"}),robotsPolicy:parseRobotsTxt(""),...extra});

test("public IP classifier rejects private, local, reserved and documentation ranges", () => {
  for (const ip of ["0.1.2.3","10.0.0.1","100.64.0.1","127.0.0.1","169.254.1.1","172.16.0.1","192.168.1.1","198.18.0.1","192.0.2.1","203.0.113.1","224.0.0.1","255.255.255.255","::1","::","::ffff:192.168.1.1","fc00::1","fe80::1","ff02::1","2001:db8::1","2002::1","3fff::1"]) {
    assert.equal(isPublicIp(ip),false,ip);
  }
  for (const ip of ["8.8.8.8","1.1.1.1","2606:4700:4700::1111"]) assert.equal(isPublicIp(ip),true,ip);
});

test("pinned DNS lookup supports Node all:true and single-address callback contracts", () => {
  const lookup = createPinnedLookup({address:"93.184.216.34",family:4});
  let allResult;
  lookup("example.com",{all:true},(error,addresses)=>{allResult={error,addresses};});
  assert.equal(allResult.error,null);
  assert.deepEqual(allResult.addresses,[{address:"93.184.216.34",family:4}]);

  let singleResult;
  lookup("example.com",{all:false},(error,address,family)=>{singleResult={error,address,family};});
  assert.equal(singleResult.error,null);
  assert.equal(singleResult.address,"93.184.216.34");
  assert.equal(singleResult.family,4);
  assert.throws(()=>createPinnedLookup(null), /pinned-address-invalid/);
});

test("DNS resolution rejects a mixed public/private answer set", async () => {
  await assert.rejects(resolvePublicDestination("example.com",async () => [
    {address:"93.184.216.34",family:4},{address:"10.0.0.8",family:4}
  ]),/dns-answer-not-public/);
});

test("safe fetch pins a validated address and returns bounded HTML metadata", async () => {
  let seen;
  const result = await fetchSafePage("https://example.com/article",options({
    request:async (url,pinned) => { seen={host:url.hostname,address:pinned.address}; return htmlResponse(); }
  }));
  assert.deepEqual(seen,{host:"example.com",address:"93.184.216.34"});
  assert.equal(result.statusCode,200);
  assert.equal(result.noindex,false);
  assert.equal(result.redirects,0);
});

test("redirects are revalidated and cannot escape the approved host registry", async () => {
  let calls=0;
  await assert.rejects(fetchSafePage("https://example.com/start",options({
    request:async () => { calls++; return {statusCode:302,headers:{location:"https://attacker.example/steal"},body:Buffer.alloc(0)}; }
  })),/source-not-approved/);
  assert.equal(calls,1);
});

test("each same-host redirect is resolved and pinned again", async () => {
  let resolutions=0,requests=0;
  const result=await fetchSafePage("https://example.com/start",{
    registry,consumeHostBudget:budget,getCrawlerControl:async()=>({enabled:true}),robotsPolicy:parseRobotsTxt(""),
    resolver:async () => { resolutions++; return [{address:"93.184.216.34",family:4}]; },
    request:async () => requests++===0
      ? {statusCode:307,headers:{location:"/final"},body:Buffer.alloc(0)}
      : htmlResponse()
  });
  assert.equal(result.redirects,1);
  assert.equal(resolutions,2);
  assert.equal(requests,2);
});

test("robots meta and X-Robots-Tag directives are surfaced for index exclusion", () => {
  assert.deepEqual(robotsDirectives({},'<html><head><meta name="robots" content="noindex, nofollow"></head></html>'),{noindex:true,nofollow:true});
  assert.equal(robotsDirectives({"x-robots-tag":"noindex"}, "<html></html>").noindex,true);
});

test("safe fetch rejects non-HTML, over-limit bodies and missing host budget", async () => {
  await assert.rejects(fetchSafePage("https://example.com/a",options({
    request:async()=>({statusCode:200,headers:{"content-type":"application/pdf"},body:Buffer.from("x")})
  })),/content-type-not-html/);
  await assert.rejects(fetchSafePage("https://example.com/a",options({
    maxBytes:4,request:async()=>htmlResponse("12345")
  })),/response-too-large/);
  await assert.rejects(fetchSafePage("https://example.com/a",{
    registry,resolver:publicResolver,getCrawlerControl:async()=>({enabled:true}),request:async()=>htmlResponse()
  }),/per-host crawl budget callback required/);
  await assert.rejects(fetchSafePage("https://example.com/a",options({
    consumeHostBudget:async()=>false,request:async()=>htmlResponse()
  })),/host-crawl-budget-exhausted/);
});


test("robots.txt is fetched securely and Disallow blocks the page request", async () => {
  let calls=0;
  await assert.rejects(fetchSafePage("https://example.com/private/page",{
    registry,consumeHostBudget:budget,getCrawlerControl:async()=>({enabled:true}),resolver:publicResolver,
    robotsCache:new Map(),
    request:async () => {
      calls++;
      return {statusCode:200,headers:{"content-type":"text/plain"},body:Buffer.from("User-agent: *\nDisallow: /private")};
    }
  }),/robots-disallowed/);
  assert.equal(calls,1);
});

test("robots 404 means no published policy; 5xx fails closed", async () => {
  let calls=0;
  const result=await fetchSafePage("https://example.com/open",{
    registry,consumeHostBudget:budget,getCrawlerControl:async()=>({enabled:true}),resolver:publicResolver,robotsCache:new Map(),
    request:async () => {
      calls++;
      return calls===1
        ? {statusCode:404,headers:{},body:Buffer.alloc(0)}
        : htmlResponse();
    }
  });
  assert.equal(result.statusCode,200);
  assert.equal(calls,2);

  await assert.rejects(fetchSafePage("https://example.com/open",{
    registry,consumeHostBudget:budget,getCrawlerControl:async()=>({enabled:true}),resolver:publicResolver,robotsCache:new Map(),
    request:async()=>({statusCode:503,headers:{},body:Buffer.alloc(0)})
  }),/robots-fetch-failed:503/);
});

test("robots policy is cached and Crawl-delay is passed to the host budget", async () => {
  const cache=new Map();
  let calls=0, pageBudgetContext;
  const consume=async (_host,_source,context) => {
    if (context?.purpose==="page") pageBudgetContext=context;
    return true;
  };
  const request=async () => {
    calls++;
    return calls===1
      ? {statusCode:200,headers:{"content-type":"text/plain"},body:Buffer.from("User-agent: *\nCrawl-delay: 7\nDisallow: /blocked")}
      : htmlResponse();
  };
  await fetchSafePage("https://example.com/one",{registry,consumeHostBudget:consume,resolver:publicResolver,getCrawlerControl:async()=>({enabled:true}),request,robotsCache:cache});
  await fetchSafePage("https://example.com/two",{registry,consumeHostBudget:consume,resolver:publicResolver,getCrawlerControl:async()=>({enabled:true}),request,robotsCache:cache});
  assert.equal(calls,3);
  assert.equal(pageBudgetContext.crawlDelaySeconds,7);
});

test("robots redirects cannot escape the approved origin", async () => {
  await assert.rejects(fetchSafePage("https://example.com/page",{
    registry,consumeHostBudget:budget,getCrawlerControl:async()=>({enabled:true}),resolver:publicResolver,robotsCache:new Map(),
    request:async()=>({statusCode:302,headers:{location:"https://other.example/robots.txt"},body:Buffer.alloc(0)})
  }),/robots-redirect-host-or-scheme-rejected/);
});


test("approved page redirects fetch and apply the destination host robots policy", async () => {
  const expandedRegistry={schemaVersion:1,sources:[
    source,
    {id:"second-source",publisher:"Second Publisher",host:"other.example",language:"en",permissionStatus:"approved",robotsStatus:"allowed",status:"enabled",crawlIntervalSeconds:3600}
  ]};
  let calls=0;
  await assert.rejects(fetchSafePage("https://example.com/start",{
    registry:expandedRegistry,consumeHostBudget:budget,resolver:publicResolver,getCrawlerControl:async()=>({enabled:true}),robotsCache:new Map(),
    request:async url => {
      calls++;
      if (calls===1) return {statusCode:200,headers:{"content-type":"text/plain"},body:Buffer.from("")};
      if (calls===2) return {statusCode:302,headers:{location:"https://other.example/blocked/page"},body:Buffer.alloc(0)};
      return {statusCode:200,headers:{"content-type":"text/plain"},body:Buffer.from("User-agent: *\nDisallow: /blocked")};
    }
  }),/robots-disallowed/);
  assert.equal(calls,3);
});


test("robots and page requests share one bounded crawl operation ID", async () => {
  const claims=[];
  let requests=0;
  const result=await fetchSafePage("https://example.com/article",{
    registry,resolver:publicResolver,getCrawlerControl:async()=>({enabled:true}),robotsCache:new Map(),
    consumeHostBudget:async (_host,_source,context)=>{claims.push(context);return true;},
    request:async()=>{
      requests++;
      return requests===1
        ? {statusCode:200,headers:{"content-type":"text/plain"},body:Buffer.from("User-agent: *\\nAllow: /")}
        : htmlResponse();
    }
  });
  assert.equal(result.statusCode,200);
  assert.equal(requests,2);
  assert.equal(claims.length,2);
  assert.equal(claims[0].purpose,"robots");
  assert.equal(claims[1].purpose,"page");
  assert.equal(typeof claims[0].operationId,"string");
  assert.equal(claims[0].operationId,claims[1].operationId);
});


test("crawler emergency stop blocks all fetches before DNS, robots or page requests", async () => {
  let dnsCalls=0,requestCalls=0;
  const stopped={registry,resolver:async()=>{dnsCalls++;return publicResolver();},
    consumeHostBudget:budget,getCrawlerControl:async()=>({enabled:false,reason:"operator-stop"}),
    request:async()=>{requestCalls++;return htmlResponse();},robotsCache:new Map()};
  await assert.rejects(fetchSafePage("https://example.com/blocked",stopped),/crawler-emergency-stop:operator-stop/);
  assert.equal(dnsCalls,0);
  assert.equal(requestCalls,0);
  await assert.rejects(fetchSafePage("https://example.com/blocked",{...stopped,getCrawlerControl:undefined}),/durable crawler control callback required/);
  await assert.rejects(fetchSafePage("https://example.com/blocked",{...stopped,getCrawlerControl:async()=>null}),/crawler-emergency-stop:control-missing-or-invalid/);
});


test("emergency stop is rechecked between robots and page requests", async () => {
  let enabled=true,requests=0;
  await assert.rejects(fetchSafePage("https://example.com/stop-mid-flight",{
    registry,resolver:publicResolver,consumeHostBudget:budget,robotsCache:new Map(),
    getCrawlerControl:async()=>({enabled,reason:"operator-stop"}),
    request:async()=>{
      requests++;
      if(requests===1){enabled=false;return {statusCode:200,headers:{"content-type":"text/plain"},body:Buffer.from("User-agent: *\\nAllow: /")};}
      return htmlResponse();
    }
  }),/crawler-emergency-stop:operator-stop/);
  assert.equal(requests,1);
});
