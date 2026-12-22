"use strict";

const { randomUUID } = require("node:crypto");
const dns = require("node:dns").promises;
const https = require("node:https");
const net = require("node:net");
const { findEnabledSourceForUrl } = require("./source-registry");
const { parseRobotsTxt, evaluateRobotsPolicy } = require("./robots-policy");

const DEFAULTS = Object.freeze({
  timeoutMs: 8000,
  maxBytes: 1024 * 1024,
  maxRedirects: 3,
  maxRobotsBytes: 256 * 1024,
  robotsCacheTtlMs: 60 * 60 * 1000,
  userAgent: "GAMGAMBot/0.1"
});

function ipv4Number(address) {
  if (net.isIP(address) !== 4) return null;
  return address.split(".").reduce((n, part) => (n << 8n) | BigInt(Number(part)), 0n);
}
function ipv6Number(address) {
  if (net.isIP(address) !== 6) return null;
  let value = address.toLowerCase().split("%")[0];
  const halves = value.split("::");
  if (halves.length > 2) return null;
  const parseSide = side => side ? side.split(":").filter(Boolean) : [];
  let left = parseSide(halves[0]), right = parseSide(halves[1] || "");
  const expandV4 = parts => {
    const last = parts[parts.length - 1];
    if (!last || net.isIP(last) !== 4) return parts;
    const n = ipv4Number(last);
    parts.pop();
    parts.push(Number((n >> 16n) & 65535n).toString(16), Number(n & 65535n).toString(16));
    return parts;
  };
  left = expandV4(left); right = expandV4(right);
  let words;
  if (halves.length === 2) {
    const missing = 8 - left.length - right.length;
    if (missing < 1) return null;
    words = [...left, ...Array(missing).fill("0"), ...right];
  } else {
    words = left;
    if (words.length !== 8) return null;
  }
  if (words.length !== 8 || words.some(x => !/^[0-9a-f]{1,4}$/.test(x))) return null;
  return words.reduce((n, word) => (n << 16n) | BigInt(parseInt(word, 16)), 0n);
}
function inV4Range(address, base, prefix) {
  const value = ipv4Number(address), start = ipv4Number(base);
  if (value === null || start === null) return false;
  const shift = 32n - BigInt(prefix);
  return (value >> shift) === (start >> shift);
}
function inV6Range(address, base, prefix) {
  const value = ipv6Number(address), start = ipv6Number(base);
  if (value === null || start === null) return false;
  const shift = 128n - BigInt(prefix);
  return (value >> shift) === (start >> shift);
}
const V4_DENY = [
  ["0.0.0.0",8],["10.0.0.0",8],["100.64.0.0",10],["127.0.0.0",8],
  ["169.254.0.0",16],["172.16.0.0",12],["192.0.0.0",24],["192.0.2.0",24],
  ["192.88.99.0",24],["192.168.0.0",16],["198.18.0.0",15],["198.51.100.0",24],
  ["203.0.113.0",24],["224.0.0.0",4],["240.0.0.0",4]
];
const V6_DENY = [
  ["::",128],["::1",128],["::ffff:0:0",96],["64:ff9b:1::",48],
  ["100::",64],["2001::",23],["2001:db8::",32],["2002::",16],["3fff::",20],
  ["fc00::",7],["fe80::",10],["ff00::",8]
];
function isPublicIp(address) {
  const family = net.isIP(address);
  if (family === 4) return !V4_DENY.some(([base,prefix]) => inV4Range(address,base,prefix));
  if (family === 6) {
    // Only global-unicast 2000::/3 is eligible; deny special-use subranges too.
    return inV6Range(address,"2000::",3) && !V6_DENY.some(([base,prefix]) => inV6Range(address,base,prefix));
  }
  return false;
}
async function resolvePublicDestination(hostname, resolver = dns.lookup) {
  if (net.isIP(hostname)) throw new Error("ip-literal-forbidden");
  const answers = await resolver(hostname, { all:true, verbatim:true });
  if (!Array.isArray(answers) || answers.length === 0) throw new Error("dns-no-addresses");
  if (answers.some(item => !item || !isPublicIp(item.address))) throw new Error("dns-answer-not-public");
  // Pin one validated answer. No second DNS lookup is permitted by the request adapter.
  return Object.freeze({ address:answers[0].address, family:net.isIP(answers[0].address) });
}
function createPinnedLookup(pinned) {
  if (!pinned || typeof pinned.address !== "string" || ![4,6].includes(pinned.family)) {
    throw new TypeError("pinned-address-invalid");
  }
  return (_hostname, lookupOptions, callback) => {
    if (lookupOptions && lookupOptions.all === true) {
      callback(null, [{ address:pinned.address, family:pinned.family }]);
      return;
    }
    callback(null, pinned.address, pinned.family);
  };
}

function requestPinned(url, pinned, options) {
  return new Promise((resolve,reject) => {
    const chunks = [];
    let bytes = 0;
    let timer;
    const clearDeadline = () => { if (timer) clearTimeout(timer); };
    const req = https.request({
      protocol:"https:", hostname:url.hostname, port:443, path:url.pathname + url.search,
      method:"GET", agent:false, servername:url.hostname,
      lookup:createPinnedLookup(pinned),
      headers:{ "user-agent":options.userAgent, "accept":"text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.1", "accept-encoding":"identity", "host":url.host }
    }, response => {
      const statusCode = response.statusCode || 0;
      const headers = response.headers || {};
      if (Number(headers["content-length"]) > options.maxBytes) {
        req.destroy(new Error("response-too-large"));
        return;
      }
      if (headers["content-encoding"] && headers["content-encoding"] !== "identity") {
        req.destroy(new Error("content-encoding-not-supported"));
        return;
      }
      response.on("data",chunk => {
        bytes += chunk.length;
        if (bytes > options.maxBytes) {
          req.destroy(new Error("response-too-large"));
          return;
        }
        chunks.push(chunk);
      });
      response.on("end",() => { clearDeadline(); resolve({statusCode,headers,body:Buffer.concat(chunks)}); });
      response.on("error",error => { clearDeadline(); reject(error); });
    });
    timer = setTimeout(() => req.destroy(new Error("request-timeout")),options.timeoutMs);
    req.on("error",error => { clearDeadline(); reject(error); });
    req.end();
  });
}
function robotsDirectives(headers, body) {
  const headerValue = String(headers["x-robots-tag"] || "").toLowerCase();
  const html = Buffer.isBuffer(body) ? body.toString("utf8") : String(body || "");
  const meta = [...html.matchAll(/<meta\b[^>]*>/giu)].map(match => match[0]);
  const metaValue = meta.filter(tag => /\bname\s*=\s*["']?robots["']?/iu.test(tag))
    .map(tag => (tag.match(/\bcontent\s*=\s*["']([^"']*)["']/iu) || [,""])[1]).join(",");
  const directives = (headerValue + "," + metaValue).split(/[\s,]+/u).filter(Boolean);
  return { noindex:directives.includes("noindex") || directives.includes("none"),
    nofollow:directives.includes("nofollow") || directives.includes("none") };
}
const defaultRobotsCache = new Map();

async function assertCrawlerRunning(config) {
  if (typeof config.getCrawlerControl !== "function") throw new TypeError("durable crawler control callback required");
  const control = await config.getCrawlerControl();
  if (!control || control.enabled !== true) {
    const reason = control && typeof control.reason === "string" ? control.reason : "control-missing-or-invalid";
    throw new Error("crawler-emergency-stop:" + reason);
  }
}

async function fetchRobotsPolicy(pageUrl, source, config) {
  const cache = config.robotsCache || defaultRobotsCache;
  const userAgent = config.userAgent || DEFAULTS.userAgent;
  const origin = new URL(pageUrl).origin;
  const cacheKey = origin + "|" + userAgent.toLowerCase();
  const now = typeof config.now === "function" ? config.now() : Date.now();
  const cached = cache.get(cacheKey);
  if (cached && cached.expiresAt > now) return cached.policy;

  const resolver = config.resolver || dns.lookup;
  const request = config.request || requestPinned;
  let current = new URL("/robots.txt",origin);
  let redirects = 0;
  let response;
  while (true) {
    if (current.protocol !== "https:" || current.hostname !== new URL(origin).hostname) {
      throw new Error("robots-redirect-host-or-scheme-rejected");
    }
    const approved = findEnabledSourceForUrl(current.toString(),config.registry);
    if (!approved.ok) throw new Error("robots-source-not-approved:" + approved.reason);
    await assertCrawlerRunning(config);
    if (!(await config.consumeHostBudget(current.hostname,source,{purpose:"robots",operationId:config.operationId}))) {
      throw new Error("robots-host-budget-exhausted");
    }
    const pinned = await resolvePublicDestination(current.hostname,resolver);
    response = await request(current,pinned,{...config,maxBytes:config.maxRobotsBytes || DEFAULTS.maxRobotsBytes});
    if ([301,302,303,307,308].includes(response.statusCode)) {
      if (redirects >= 5) throw new Error("robots-redirect-limit-exceeded");
      if (!response.headers.location) throw new Error("robots-redirect-location-missing");
      const next = new URL(response.headers.location,current);
      if (next.protocol !== "https:" || next.hostname !== current.hostname) {
        throw new Error("robots-redirect-host-or-scheme-rejected");
      }
      current = next;
      redirects += 1;
      continue;
    }
    break;
  }

  let policy;
  if (response.statusCode === 404 || response.statusCode === 410) {
    policy = parseRobotsTxt("",userAgent);
  } else if (response.statusCode === 401 || response.statusCode === 403) {
    policy = parseRobotsTxt("User-agent: *\nDisallow: /",userAgent);
  } else if (response.statusCode >= 200 && response.statusCode < 300) {
    const contentType = String(response.headers["content-type"] || "").split(";")[0].trim().toLowerCase();
    if (contentType !== "text/plain") throw new Error("robots-content-type-rejected");
    const body = Buffer.isBuffer(response.body) ? response.body : Buffer.from(response.body || "");
    if (body.length > (config.maxRobotsBytes || DEFAULTS.maxRobotsBytes)) throw new Error("robots-response-too-large");
    policy = parseRobotsTxt(body.toString("utf8"),userAgent);
  } else {
    // Network errors and server failures must not silently turn into permission to crawl.
    throw new Error("robots-fetch-failed:" + response.statusCode);
  }
  cache.set(cacheKey,{policy,expiresAt:now + (config.robotsCacheTtlMs || DEFAULTS.robotsCacheTtlMs)});
  return policy;
}

async function fetchSafePage(input, options = {}) {
  const config = {...DEFAULTS,...options};
  if (typeof config.getCrawlerControl !== "function") throw new TypeError("durable crawler control callback required");
  const control = await config.getCrawlerControl();
  if (!control || control.enabled !== true) {
    const reason = control && typeof control.reason === "string" ? control.reason : "control-missing-or-invalid";
    throw new Error("crawler-emergency-stop:" + reason);
  }
  if (!config.registry || !Array.isArray(config.registry.sources)) throw new TypeError("approved source registry required");
  if (typeof config.consumeHostBudget !== "function") throw new TypeError("per-host crawl budget callback required");
  const resolver = config.resolver || dns.lookup;
  const request = config.request || requestPinned;
  const operationId = config.operationId || randomUUID();
  if (typeof operationId !== "string" || !operationId.trim() || operationId.length > 128) throw new TypeError("crawl-operation-id-invalid");
  let current;
  try { current = new URL(input); } catch { throw new TypeError("invalid-url"); }
  let redirects = 0;
  let robotsHost = null;
  let robotsPolicy = null;
  while (true) {
    const approved = findEnabledSourceForUrl(current.toString(),config.registry);
    if (!approved.ok) throw new Error("source-not-approved:" + approved.reason);
    if (robotsHost !== current.hostname) {
      robotsPolicy = robotsHost === null && config.robotsPolicy ? config.robotsPolicy : await fetchRobotsPolicy(current,approved.source,{...config,operationId});
      robotsHost = current.hostname;
    }
    const robotsDecision = evaluateRobotsPolicy(robotsPolicy,current);
    if (!robotsDecision.allowed) {
      throw new Error("robots-disallowed:" + robotsDecision.matchedRule.path);
    }
    if (!(await config.consumeHostBudget(current.hostname,approved.source,{
      purpose:"page",crawlDelaySeconds:robotsPolicy.crawlDelaySeconds,operationId
    }))) throw new Error("host-crawl-budget-exhausted");
    await assertCrawlerRunning(config);
    const pinned = await resolvePublicDestination(current.hostname,resolver);
    await assertCrawlerRunning(config);
    const response = await request(current,pinned,config);
    const status = response.statusCode;
    if ([301,302,303,307,308].includes(status)) {
      if (redirects >= config.maxRedirects) throw new Error("redirect-limit-exceeded");
      const location = response.headers.location;
      if (!location) throw new Error("redirect-location-missing");
      const next = new URL(location,current);
      if (next.protocol !== "https:") throw new Error("redirect-must-use-https");
      current = next;
      redirects += 1;
      continue;
    }
    if (status < 200 || status >= 300) throw new Error("http-status:" + status);
    const contentType = String(response.headers["content-type"] || "").split(";")[0].trim().toLowerCase();
    if (!["text/html","application/xhtml+xml"].includes(contentType)) throw new Error("content-type-not-html");
    const body = Buffer.isBuffer(response.body) ? response.body : Buffer.from(response.body || "");
    if (body.length > config.maxBytes) throw new Error("response-too-large");
    const directives = robotsDirectives(response.headers,body);
    return Object.freeze({
      url:current.toString(), statusCode:status, contentType,
      body:body.toString("utf8"), bytes:body.length, redirects,
      noindex:directives.noindex, nofollow:directives.nofollow,
      resolvedAddress:pinned.address
    });
  }
}

module.exports = { fetchSafePage, fetchRobotsPolicy, isPublicIp, resolvePublicDestination, robotsDirectives, createPinnedLookup };
