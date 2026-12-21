"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { parseRobotsTxt, evaluateRobotsPolicy } = require("../src/robots-policy");

test("robots parser selects the most specific GAMGAM user-agent group", () => {
  const policy = parseRobotsTxt([
    "User-agent: *",
    "Disallow: /private",
    "",
    "User-agent: GAMGAMBot",
    "Disallow: /drafts",
    "Allow: /drafts/public"
  ].join("\n"));
  assert.equal(evaluateRobotsPolicy(policy,"https://example.com/private").allowed,true);
  assert.equal(evaluateRobotsPolicy(policy,"https://example.com/drafts/one").allowed,false);
  assert.equal(evaluateRobotsPolicy(policy,"https://example.com/drafts/public/story").allowed,true);
});

test("robots parser combines matching groups and prefers the longest matching rule", () => {
  const policy = parseRobotsTxt([
    "User-agent: GAMGAMBot",
    "Disallow: /articles",
    "",
    "User-agent: gamgam",
    "Allow: /articles/public",
    "Disallow: /articles/private"
  ].join("\n"));
  assert.equal(evaluateRobotsPolicy(policy,"https://example.com/articles/public/1").allowed,true);
  assert.equal(evaluateRobotsPolicy(policy,"https://example.com/articles/private/1").allowed,false);
});

test("Allow wins equal-specificity ties and empty Disallow means no restriction", () => {
  const policy = parseRobotsTxt([
    "User-agent: *",
    "Disallow:",
    "Disallow: /same",
    "Allow: /same"
  ].join("\n"));
  assert.equal(evaluateRobotsPolicy(policy,"https://example.com/open").allowed,true);
  assert.equal(evaluateRobotsPolicy(policy,"https://example.com/same").allowed,true);
});

test("wildcards, end anchors, and query strings are evaluated", () => {
  const policy = parseRobotsTxt([
    "User-agent: *",
    "Disallow: /*?session=",
    "Disallow: /private$"
  ].join("\n"));
  assert.equal(evaluateRobotsPolicy(policy,"https://example.com/search?q=ok").allowed,true);
  assert.equal(evaluateRobotsPolicy(policy,"https://example.com/search?session=abc").allowed,false);
  assert.equal(evaluateRobotsPolicy(policy,"https://example.com/private").allowed,false);
  assert.equal(evaluateRobotsPolicy(policy,"https://example.com/private/child").allowed,true);
});

test("parser handles BOM, comments, crawl-delay, and deduplicated sitemap declarations", () => {
  const policy = parseRobotsTxt([
    "\uFEFFUser-agent: GAMGAMBot # crawler",
    "Crawl-delay: 2.5",
    "",
    "User-agent: GAMGAMBot",
    "Crawl-delay: 4",
    "Sitemap: https://example.com/sitemap.xml",
    "Sitemap: https://example.com/sitemap.xml",
    "Disallow: /blocked # private area"
  ].join("\n"));
  assert.equal(policy.crawlDelaySeconds,4);
  assert.deepEqual(policy.sitemaps,["https://example.com/sitemap.xml"]);
  assert.equal(evaluateRobotsPolicy(policy,"https://example.com/blocked").allowed,false);
});

test("no matching user-agent falls back to wildcard and no applicable rule allows access", () => {
  const policy = parseRobotsTxt("User-agent: OtherBot\nDisallow: /\n\nUser-agent: *\nDisallow: /secret");
  assert.equal(evaluateRobotsPolicy(parseRobotsTxt("User-agent: OtherBot\nDisallow: /"),"https://example.com/a").allowed,true);
  assert.equal(evaluateRobotsPolicy(policy,"https://example.com/secret").allowed,false);
});
