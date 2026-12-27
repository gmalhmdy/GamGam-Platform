"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { extractHtmlMetadata } = require("../src/html-metadata");
const { createCrawlIndexProcessor } = require("../src/crawl-index-processor");

const registry = {
  schemaVersion: 1,
  sources: [{
    id: "sample-publisher",
    publisher: "ناشر تجريبي",
    host: "publisher.example",
    language: "ar",
    permissionStatus: "approved",
    robotsStatus: "allowed",
    status: "enabled",
    crawlIntervalSeconds: 3600
  }]
};

test("HTML metadata extraction strips executable markup, decodes text and keeps same-host canonical URLs", () => {
  const html = `<!doctype html>
    <html lang="ar"><head>
      <title>إطلاق &amp; تحديث محرك البحث</title>
      <meta name="description" content="ملخص &amp; وصف موثوق">
      <link rel="canonical" href="/story?id=3&amp;utm_source=feed">
      <script>window.secret = "must not be indexed";</script>
    </head><body><p>نص الصفحة</p></body></html>`;
  const metadata = extractHtmlMetadata(html, "https://publisher.example/story?ref=feed", "en");
  assert.equal(metadata.title, "إطلاق & تحديث محرك البحث");
  assert.equal(metadata.excerpt, "ملخص & وصف موثوق");
  assert.equal(metadata.language, "ar");
  assert.equal(metadata.canonicalUrl, "https://publisher.example/story?id=3");
  assert.ok(!metadata.excerpt.includes("must not be indexed"));
});

test("HTML metadata extraction ignores cross-host canonical hints and bounds the excerpt", () => {
  const html = `<html lang="en"><head><title>Publisher title</title>
    <meta property="og:description" content="${"long description ".repeat(40)}">
    <link rel="canonical" href="https://other.example/copied"></head><body></body></html>`;
  const metadata = extractHtmlMetadata(html, "https://publisher.example/page", "ar");
  assert.equal(metadata.canonicalUrl, "https://publisher.example/page");
  assert.equal(metadata.language, "en");
  assert.equal(metadata.excerpt.length, 280);
});

test("crawl processor indexes only approved, indexable pages and attributes the publisher", async () => {
  let captured;
  let fetched = 0;
  const processor = createCrawlIndexProcessor({
    registry,
    index: { async upsert(record) { captured = record; return { status: "indexed" }; } },
    async fetchPage(url, source) {
      fetched += 1;
      assert.equal(url, "https://publisher.example/story");
      assert.equal(source.id, "sample-publisher");
      return {
        url,
        statusCode: 200,
        noindex: false,
        body: '<html lang="ar"><head><title>خبر موثوق</title><meta name="description" content="ملخص الخبر"></head></html>'
      };
    },
    now: () => Date.parse("2026-12-27T12:30:00.000Z")
  });

  const result = await processor({ url: "https://publisher.example/story" });
  assert.equal(result.status, "indexed");
  assert.equal(result.publisher, "ناشر تجريبي");
  assert.equal(captured.sourceId, "sample-publisher");
  assert.equal(captured.publisher, "ناشر تجريبي");
  assert.equal(captured.title, "خبر موثوق");
  assert.equal(captured.language, "ar");
  assert.equal(captured.crawledAt, "2026-12-27T12:30:00.000Z");
  assert.equal(fetched, 1);
});

test("crawl processor skips noindex pages and rejects hosts outside the approved registry", async () => {
  let writes = 0;
  let fetches = 0;
  const processor = createCrawlIndexProcessor({
    registry,
    index: { async upsert() { writes += 1; } },
    async fetchPage(url) {
      fetches += 1;
      return {
        url,
        noindex: true,
        body: "<html><head><title>Private noindex page</title></head></html>"
      };
    }
  });

  const skipped = await processor({ url: "https://publisher.example/private" });
  assert.deepEqual(skipped, { status: "skipped", reason: "noindex" });
  await assert.rejects(
    processor({ url: "https://unapproved.example/page" }),
    /source-not-approved/
  );
  assert.equal(fetches, 1);
  assert.equal(writes, 0);
});
