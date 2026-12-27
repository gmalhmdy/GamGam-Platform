"use strict";

const { findEnabledSourceForUrl } = require("./source-registry");
const { extractHtmlMetadata } = require("./html-metadata");

function createCrawlIndexProcessor({ registry, index, fetchPage, now = Date.now } = {}) {
  if (!registry || !Array.isArray(registry.sources)) {
    throw new TypeError("approved-source-registry-required");
  }
  if (!index || typeof index.upsert !== "function") {
    throw new TypeError("persistent-search-index-required");
  }
  if (typeof fetchPage !== "function") {
    throw new TypeError("guarded-safe-page-fetch-required");
  }
  if (typeof now !== "function") throw new TypeError("clock-function-required");

  return async function processCrawlJob(job) {
    const url = job && (job.url || job.canonical_url);
    const approved = findEnabledSourceForUrl(url, registry);
    if (!approved.ok) throw new Error("source-not-approved:" + approved.reason);

    const fetched = await fetchPage(url, approved.source);
    if (!fetched || typeof fetched.body !== "string" || typeof fetched.url !== "string") {
      throw new TypeError("safe-fetch-result-invalid");
    }
    if (fetched.noindex === true) {
      return Object.freeze({ status: "skipped", reason: "noindex" });
    }

    const metadata = extractHtmlMetadata(fetched.body, fetched.url, approved.source.language);
    if (!metadata.title) {
      return Object.freeze({ status: "skipped", reason: "title-missing" });
    }

    const timestamp = new Date(now()).toISOString();
    const indexed = await index.upsert({
      sourceId: approved.source.id,
      publisher: approved.source.publisher,
      language: metadata.language,
      url: metadata.canonicalUrl,
      title: metadata.title,
      excerpt: metadata.excerpt,
      crawledAt: timestamp,
      indexedAt: timestamp
    });
    return Object.freeze({
      status: "indexed",
      canonicalUrl: metadata.canonicalUrl,
      publisher: approved.source.publisher,
      index: indexed
    });
  };
}

module.exports = { createCrawlIndexProcessor };
