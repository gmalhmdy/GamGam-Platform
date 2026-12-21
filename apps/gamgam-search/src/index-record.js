"use strict";
const { canonicalizeUrl } = require("./url-policy");
const MAX_TITLE_LENGTH = 300, MAX_EXCERPT_LENGTH = 280;
const LANGUAGE_TAG = /^[a-z]{2,3}(?:-[A-Z]{2})?$/;
function plainText(value,maxLength) {
  return String(value ?? "").replace(/<[^>]*>/g," ").replace(/&nbsp;/gi," ").replace(/&amp;/gi,"&")
    .replace(/&lt;/gi,"<").replace(/&gt;/gi,">").replace(/&quot;/gi,'"').replace(/&#39;/gi,"'")
    .replace(/[\u0000-\u001F\u007F]/gu," ").replace(/\s+/gu," ").trim().slice(0,maxLength);
}
function validTimestamp(value,field) {
  const date = new Date(value);
  if (!value || Number.isNaN(date.getTime())) throw new TypeError(field + " must be a valid timestamp");
  return date.toISOString();
}
function createIndexRecord(input) {
  if (!input || typeof input !== "object") throw new TypeError("record input required");
  if (input.noindex === true) throw new TypeError("noindex pages cannot be indexed");
  if (typeof input.sourceId !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(input.sourceId)) throw new TypeError("valid sourceId required");
  if (typeof input.publisher !== "string" || !input.publisher.trim()) throw new TypeError("publisher required");
  if (!LANGUAGE_TAG.test(input.language || "")) throw new TypeError("valid language required");
  const title = plainText(input.title,MAX_TITLE_LENGTH);
  if (!title) throw new TypeError("title required");
  const canonicalUrl = canonicalizeUrl(input.url);
  const excerpt = plainText(input.excerpt,MAX_EXCERPT_LENGTH);
  return Object.freeze({
    id:canonicalUrl, canonicalUrl, title, publisher:input.publisher.trim().slice(0,160),
    sourceId:input.sourceId, language:input.language, excerpt:excerpt || null,
    crawledAt:validTimestamp(input.crawledAt,"crawledAt"),
    indexedAt:validTimestamp(input.indexedAt,"indexedAt")
  });
}
module.exports = { createIndexRecord, MAX_TITLE_LENGTH, MAX_EXCERPT_LENGTH };
