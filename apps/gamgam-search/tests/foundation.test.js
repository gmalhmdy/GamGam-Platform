"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { validateCrawlUrl, canonicalizeUrl } = require("../src/url-policy");
const { validateSourceRegistry, findEnabledSourceForUrl } = require("../src/source-registry");
const { normalizeSearchText, tokenizeSearchText } = require("../src/arabic");
const { createIndexRecord } = require("../src/index-record");

test("crawler URL gate accepts only HTTPS public-looking DNS names", () => {
  assert.equal(validateCrawlUrl("https://example.com/page").ok,true);
  for (const url of ["http://example.com","file:///etc/passwd","https://localhost/","https://service.local/","https://127.0.0.1/","https://10.0.0.2/","https://[::1]/","https://user:pass@example.com/","https://example.com:8443/"]) assert.equal(validateCrawlUrl(url).ok,false,url);
});
test("canonical URLs remove fragments and common tracking parameters deterministically", () => {
  assert.equal(canonicalizeUrl("https://example.com/a?utm_source=x&b=2&a=1#section"),"https://example.com/a?a=1&b=2");
});
test("source registry is empty by default and valid without silently approving sources", () => {
  const registry = JSON.parse(fs.readFileSync(path.join(__dirname,"../source-registry.json"),"utf8"));
  assert.deepEqual(registry.sources,[]);
  assert.deepEqual(validateSourceRegistry(registry),{ok:true,errors:[]});
  assert.equal(findEnabledSourceForUrl("https://example.com",registry).reason,"host-not-allowlisted");
});
test("source registry rejects robots-unknown enabled sources", () => {
  const source = {id:"sample-source",publisher:"Sample Publisher",host:"example.com",language:"en",permissionStatus:"approved",robotsStatus:"unknown",status:"enabled",crawlIntervalSeconds:3600};
  const result = validateSourceRegistry({schemaVersion:1,sources:[source]});
  assert.equal(result.ok,false);
  assert.ok(result.errors.includes("sources[0]:enabled-source-must-have-allowed-robots"));
});
test("source allowlist requires exact host match and approved permission/robots state", () => {
  const registry = {schemaVersion:1,sources:[{id:"sample-source",publisher:"Sample Publisher",host:"example.com",language:"en",permissionStatus:"approved",robotsStatus:"allowed",status:"enabled",crawlIntervalSeconds:3600}]};
  assert.equal(findEnabledSourceForUrl("https://example.com/article",registry).ok,true);
  assert.equal(findEnabledSourceForUrl("https://sub.example.com/article",registry).ok,false);
});
test("Arabic normalization unifies common alef forms, ya variants, diacritics, and tatweel", () => {
  assert.equal(normalizeSearchText("إِبْرَاهِيمُ"),"ابراهيم");
  assert.equal(normalizeSearchText("على الـمُسْتَخْدِم"),"علي المستخدم");
  assert.deepEqual(tokenizeSearchText("جمجم Search 2026"),["جمجم","search","2026"]);
});
test("index records preserve publisher metadata and enforce safe bounded text", () => {
  const record = createIndexRecord({sourceId:"sample-source",publisher:"ناشر تجريبي",language:"ar",url:"https://example.com/story?utm_medium=social",title:"<b>عنوان الخبر</b>",excerpt:"<p>ملخص &amp; قصير</p>",crawledAt:"2026-12-21T10:00:00Z",indexedAt:"2026-12-21T10:01:00Z"});
  assert.equal(record.canonicalUrl,"https://example.com/story");
  assert.equal(record.id,record.canonicalUrl);
  assert.equal(record.title,"عنوان الخبر");
  assert.equal(record.excerpt,"ملخص & قصير");
  assert.equal(record.publisher,"ناشر تجريبي");
  assert.ok(Object.isFrozen(record));
});
test("index rejects noindex, unsafe URLs, missing publisher, and invalid timestamps", () => {
  const base = {sourceId:"sample-source",publisher:"Publisher",language:"en",url:"https://example.com/",title:"Title",crawledAt:"2026-12-21T10:00:00Z",indexedAt:"2026-12-21T10:01:00Z"};
  assert.throws(()=>createIndexRecord({...base,noindex:true}),/noindex/);
  assert.throws(()=>createIndexRecord({...base,url:"http://127.0.0.1"}),/Unsafe crawl URL/);
  assert.throws(()=>createIndexRecord({...base,publisher:""}),/publisher required/);
  assert.throws(()=>createIndexRecord({...base,indexedAt:"bad-date"}),/valid timestamp/);
});
