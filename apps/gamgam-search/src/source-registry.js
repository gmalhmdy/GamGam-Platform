"use strict";
const { validateCrawlUrl } = require("./url-policy");
const SOURCE_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const LANGUAGE_TAG = /^[a-z]{2,3}(?:-[A-Z]{2})?$/;
function validateSourceRegistry(registry) {
  const errors = [];
  if (!registry || registry.schemaVersion !== 1 || !Array.isArray(registry.sources)) return { ok:false, errors:["registry-schema-invalid"] };
  const seenIds = new Set(), seenHosts = new Set();
  for (const [index,source] of registry.sources.entries()) {
    const p = "sources[" + index + "]";
    if (!source || typeof source !== "object") { errors.push(p + ":not-an-object"); continue; }
    if (!SOURCE_ID.test(source.id || "")) errors.push(p + ":invalid-id");
    if (seenIds.has(source.id)) errors.push(p + ":duplicate-id");
    seenIds.add(source.id);
    if (typeof source.publisher !== "string" || !source.publisher.trim()) errors.push(p + ":publisher-required");
    if (typeof source.host !== "string" || !/^[a-z0-9.-]+$/.test(source.host) || !source.host.includes(".") || source.host.startsWith(".") || source.host.endsWith(".") || source.host.includes("..")) errors.push(p + ":invalid-exact-host");
    if (seenHosts.has(source.host)) errors.push(p + ":duplicate-host");
    seenHosts.add(source.host);
    if (!LANGUAGE_TAG.test(source.language || "")) errors.push(p + ":invalid-language");
    if (source.permissionStatus !== "approved") errors.push(p + ":permission-not-approved");
    if (!["allowed","unknown","disallowed"].includes(source.robotsStatus)) errors.push(p + ":invalid-robots-status");
    if (!["enabled","paused"].includes(source.status)) errors.push(p + ":invalid-status");
    if (source.status === "enabled" && source.robotsStatus !== "allowed") errors.push(p + ":enabled-source-must-have-allowed-robots");
    if (!Number.isInteger(source.crawlIntervalSeconds) || source.crawlIntervalSeconds < 60 || source.crawlIntervalSeconds > 86400) errors.push(p + ":crawl-interval-out-of-range");
    if (source.host && source.host !== source.host.toLowerCase()) errors.push(p + ":host-must-be-lowercase");
  }
  return { ok:errors.length===0, errors };
}
function findEnabledSourceForUrl(input,registry) {
  const checked = validateCrawlUrl(input);
  if (!checked.ok) return { ok:false, reason:checked.reason };
  const validation = validateSourceRegistry(registry);
  if (!validation.ok) return { ok:false, reason:"registry-invalid", errors:validation.errors };
  const source = registry.sources.find(item => item.status==="enabled" && item.permissionStatus==="approved" && item.robotsStatus==="allowed" && item.host===checked.url.hostname);
  return source ? { ok:true, source } : { ok:false, reason:"host-not-allowlisted" };
}
module.exports = { validateSourceRegistry, findEnabledSourceForUrl };
