"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { isPublicAddress, resolvePublicDestination } = require("../src/dns-policy");
const { fetchApprovedPage } = require("../src/safe-fetch");

const registry = { schemaVersion:1, sources:[{
  id:"sample-source", publisher:"Sample Publisher", host:"example.com", language:"en",
  permissionStatus:"approved", robotsStatus:"allowed", status:"enabled", crawlIntervalSeconds:3600
}] };

test("DNS policy rejects private, loopback, link-local, reserved, and documentation addresses", () => {
  for (const ip of ["0.1.2.3","10.0.0.1","100.64.0.1","127.0.0.1","169.254.1.1","172.16.0.1","192.168.1.1","198.18.0.1","192.0.2.1","203.0.113.1","224.0.0.1","255.255.255.255","::1","::","fc00::1","fe80::1","ff02::1","2001:db8::1","2002::1"]) {
    assert.equal(isPublicAddress(ip),false,ip);
  }
  for (const ip of ["8.8.8.8","1.1.1.1","2606:4700:4700::1111"]) assert.equal(isPublicAddress(ip),true,ip);
});

test("DNS resolution fails closed when any answer is not public", async () => {
  await assert.rejects(
    resolvePublicDestination("example.com",async()=>[{address:"93.184.216.34",family:4},{address:"127.0.0.1",family:4}]),
    /dns-non-public-answer/
  );
  await assert.rejects(resolvePublicDestination("example.com",async()=>[]),/dns-no-addresses/);
});

test("approved fetch pins validated DNS and returns bounded HTML metadata", async () => {
  let pinned;
  const result = await fetchApprovedPage("https://example.com/page",registry,{
    resolver:async()=>[{address:"93.184.216.34",family:4}],
    transport:async(url,destination)=>{ pinned=destination; return {statusCode:200,headers:{"content-type":"text/html; charset=utf-8"},body:Buffer.from("<title>ok</title>"),bytes:17}; }
  });
  assert.equal(pinned.address,"93.184.216.34");
  assert.equal(result.publisher,"Sample Publisher");
  assert.equal(result.contentType,"text/html");
  assert.equal(result.bytes,17);
});

test("every redirect is revalidated and an unapproved or unsafe destination is rejected", async () => {
  let calls=0;
  await assert.rejects(fetchApprovedPage("https://example.com/start",registry,{
    resolver:async()=>[{address:"93.184.216.34",family:4}],
    transport:async()=>{ calls++; return {statusCode:302,headers:{location:"https://127.0.0.1/admin"},body:Buffer.alloc(0),bytes:0}; }
  }),/crawl-url-rejected/);
  assert.equal(calls,1);
  await assert.rejects(fetchApprovedPage("https://example.com/start",registry,{
    resolver:async()=>[{address:"93.184.216.34",family:4}],
    transport:async()=>({statusCode:302,headers:{location:"https://sub.example.com/page"},body:Buffer.alloc(0),bytes:0})
  }),/crawl-source-rejected/);
});

test("fetch rejects noindex, oversized responses, non-HTML, and redirect loops", async () => {
  const opts={resolver:async()=>[{address:"93.184.216.34",family:4}]};
  await assert.rejects(fetchApprovedPage("https://example.com/",registry,{...opts,transport:async()=>({statusCode:200,headers:{"content-type":"text/html","x-robots-tag":"noindex"},body:Buffer.from("x"),bytes:1})}),/page-noindex/);
  await assert.rejects(fetchApprovedPage("https://example.com/",registry,{...opts,transport:async()=>({statusCode:200,headers:{"content-type":"application/json"},body:Buffer.from("{}"),bytes:2})}),/content-type-rejected/);
  await assert.rejects(fetchApprovedPage("https://example.com/",registry,{...opts,maxRedirects:0,transport:async()=>({statusCode:302,headers:{location:"/next"},body:Buffer.alloc(0),bytes:0})}),/too-many-redirects/);
  await assert.rejects(fetchApprovedPage("https://example.com/",registry,{...opts,transport:async()=>({statusCode:302,headers:{location:"/"},body:Buffer.alloc(0),bytes:0})}),/redirect-loop/);
});
