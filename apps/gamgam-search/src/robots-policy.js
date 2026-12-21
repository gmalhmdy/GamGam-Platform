"use strict";

function escapeRegex(value) {
  return value.replace(/[\\^$.*+?()[\]{}|]/gu,"\\$&");
}
function compileRulePath(value) {
  const anchored = value.endsWith("$");
  const source = anchored ? value.slice(0,-1) : value;
  const expression = source.split("*").map(escapeRegex).join(".*");
  return new RegExp("^" + expression + (anchored ? "$" : ""), "u");
}
function parseRobotsTxt(text,userAgent="GAMGAMBot") {
  const groups = [];
  const sitemaps = [];
  let group = null;
  let hasDirective = false;
  for (const rawLine of String(text || "").replace(/^\uFEFF/u,"").split(/\r?\n/u)) {
    const line = rawLine.replace(/#.*$/u,"").trim();
    if (!line) continue;
    const separator = line.indexOf(":");
    if (separator < 1) continue;
    const key = line.slice(0,separator).trim().toLowerCase();
    const value = line.slice(separator + 1).trim();
    if (key === "sitemap") {
      if (value) sitemaps.push(value);
      continue;
    }
    if (key === "user-agent") {
      if (!group || hasDirective) {
        group = {agents:[],rules:[],crawlDelaySeconds:null};
        groups.push(group);
        hasDirective = false;
      }
      if (value) group.agents.push(value.toLowerCase());
      continue;
    }
    if (!group) continue;
    if (key === "allow" || key === "disallow") {
      hasDirective = true;
      if (value) group.rules.push({type:key,path:value,regex:compileRulePath(value),specificity:value.replace(/\*/gu,"").replace(/\$/u,"").length});
    } else if (key === "crawl-delay") {
      hasDirective = true;
      const delay = Number(value);
      if (Number.isFinite(delay) && delay >= 0 && delay <= 86400) group.crawlDelaySeconds = delay;
    } else {
      hasDirective = true;
    }
  }

  const agent = String(userAgent || "").toLowerCase();
  const matching = groups.map(candidate => ({
    candidate,
    specificity:Math.max(-1,...candidate.agents.filter(token => token === "*" || (token && agent.includes(token))).map(token => token === "*" ? 0 : token.length))
  })).filter(item => item.specificity >= 0);
  const specific = matching.filter(item => item.specificity > 0);
  const selected = (specific.length ? specific : matching.filter(item => item.specificity === 0)).map(item => item.candidate);
  const rules = selected.flatMap(item => item.rules);
  const delays = selected.map(item => item.crawlDelaySeconds).filter(value => value !== null);
  return Object.freeze({
    userAgent,
    rules:Object.freeze(rules),
    crawlDelaySeconds:delays.length ? Math.max(...delays) : null,
    sitemaps:Object.freeze([...new Set(sitemaps)])
  });
}
function evaluateRobotsPolicy(policy,url) {
  if (!policy || !Array.isArray(policy.rules)) throw new TypeError("parsed robots policy required");
  const parsed = url instanceof URL ? url : new URL(String(url));
  const target = parsed.pathname + parsed.search;
  const matches = policy.rules.filter(rule => rule.regex.test(target));
  if (!matches.length) return Object.freeze({allowed:true,matchedRule:null});
  matches.sort((a,b) => b.specificity - a.specificity || (a.type === b.type ? 0 : a.type === "allow" ? -1 : 1));
  const winner = matches[0];
  return Object.freeze({allowed:winner.type === "allow",matchedRule:{type:winner.type,path:winner.path}});
}
module.exports = { parseRobotsTxt, evaluateRobotsPolicy };
