"use strict";
const net = require("node:net");
const TRACKING_PARAMS = new Set(["fbclid","gclid","dclid","msclkid","mc_cid","mc_eid","ref_src"]);
function isPublicDnsHostname(hostname) {
  const host = String(hostname || "").toLowerCase().replace(/^\[|\]$/g, "");
  if (!host || net.isIP(host)) return false;
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal") || host.endsWith(".test") || host.endsWith(".invalid")) return false;
  if (!host.includes(".") || host.length > 253 || host.endsWith(".")) return false;
  return host.split(".").every(label => label.length >= 1 && label.length <= 63 && /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(label));
}
/* Syntax gate only. Before networking, resolve DNS, reject every non-public answer,
   pin the vetted address, and repeat validation for every redirect (SSRF/DNS rebinding). */
function validateCrawlUrl(input) {
  let url;
  try { url = new URL(input); } catch { return { ok: false, reason: "invalid-url" }; }
  if (url.protocol !== "https:") return { ok: false, reason: "https-required" };
  if (url.username || url.password) return { ok: false, reason: "credentials-forbidden" };
  if (url.port && url.port !== "443") return { ok: false, reason: "port-forbidden" };
  if (!isPublicDnsHostname(url.hostname)) return { ok: false, reason: "non-public-host" };
  return { ok: true, url };
}
function canonicalizeUrl(input) {
  const checked = validateCrawlUrl(input);
  if (!checked.ok) throw new TypeError("Unsafe crawl URL: " + checked.reason);
  const url = checked.url;
  url.hash = "";
  for (const key of [...url.searchParams.keys()]) {
    const lower = key.toLowerCase();
    if (lower.startsWith("utm_") || TRACKING_PARAMS.has(lower)) url.searchParams.delete(key);
  }
  const sorted = [...url.searchParams.entries()].sort(([ak,av],[bk,bv]) => ak.localeCompare(bk) || av.localeCompare(bv));
  url.search = "";
  for (const [key,value] of sorted) url.searchParams.append(key,value);
  return url.toString();
}
module.exports = { validateCrawlUrl, canonicalizeUrl, isPublicDnsHostname };
