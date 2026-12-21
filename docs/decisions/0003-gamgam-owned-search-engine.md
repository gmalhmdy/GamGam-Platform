# ADR 0003: GAMGAM-owned web search engine

- **Status:** Proposed for product-owner review.
- **Date:** 2026-12-21
- **Related:** ADR 0002 (GAMGAM Main and Search/news presentation).

## Context

The product owner requires GAMGAM Search to be a search engine owned and operated by GAMGAM, not a search-box skin, metasearch proxy, or results feed supplied by Google, Bing, DuckDuckGo, or another external search provider.

The current GAMGAM Main search interaction only filters news cards already loaded in the page. It is not web search. The existing Search/news portal remains the user-facing entry point, while the search-engine backend is a distinct capability owned by GAMGAM.

## Decision

1. GAMGAM Search will build and operate its own crawler, searchable index, query API, and ranking logic. GAMGAM owns the code, index schema, crawl policy, and ranking rules.
2. Search queries submitted by users are processed by GAMGAM infrastructure. They are not forwarded to an external search engine to obtain results.
3. The first release is deliberately bounded: an explicitly curated allowlist of Egyptian and Arabic websites and permitted public resources. Coverage expands by reviewed source groups and measured capacity; it is not represented as indexing the entire internet.
4. Search results store and display only information needed for discovery: canonical URL, page title, publisher/domain, permitted short excerpt or generated snippet, language, crawl/index timestamps, and safe ranking signals. Do not republish full protected articles or restricted content.
5. Crawling must respect applicable law, site terms, robots directives, publisher permissions, rate limits, and noindex/nofollow signals. A source can be paused or removed promptly.
6. The crawler must defend against SSRF and hostile content: resolve and validate public destinations, block private/loopback/link-local/reserved IP ranges, revalidate redirects, restrict schemes and ports, cap response size and duration, accept only approved content types, and never execute crawled scripts.
7. URL handling must normalize canonical URLs, remove tracking parameters where safe, detect duplicates, and avoid crawl traps, unbounded query URLs, and repeated pagination.
8. Arabic search quality is a first-class requirement: normalize common Arabic letter variants and diacritics for matching while preserving the original title for display; add tested tokenization, stop-word handling, and ranking improvements incrementally.
9. No paid search provider, subscription, or recurring infrastructure cost is authorized by this decision. Do not enable billing or move to a paid Cloudflare plan without separate explicit approval.
10. Cloudflare Workers, D1, R2, and Queues may be evaluated as implementation components, but no single service is assumed to support large-scale web indexing. Before implementation, benchmark free-tier limits, storage growth, write throughput, query latency, crawl scheduling, and retention. Keep storage and indexing interfaces replaceable.
11. GAMGAM Main must clearly distinguish local news filtering from full web search until the owned index is deployed and verified. Never label a prototype, empty index, or static sample as live web search.

## Initial implementation stages

### Stage 1 — safe, bounded foundation
- Define source registry and allowlist with publisher, domain, language, permission/robots status, crawl interval, and enabled/paused state.
- Implement URL validation, robots policy, per-host crawl limits, redirect checks, response limits, canonicalization, and deduplication.
- Build a small test corpus of approved Egyptian and Arabic pages; do not launch an unrestricted crawler.

### Stage 2 — owned index and query service
- Define index records and retention/deletion rules.
- Implement indexing and Arabic-aware query normalization.
- Provide a GAMGAM-owned search API with pagination, safe snippets, source attribution, and deterministic baseline ranking.
- Do not send user queries to third-party search providers or analytics services.

### Stage 3 — product integration and quality gates
- Connect the GAMGAM Search interface to the owned API only after end-to-end tests pass.
- Test Arabic queries, spelling variants, duplicate pages, stale pages, removed pages, empty results, malicious URLs/content, rate limits, and low-bandwidth mobile behavior.
- Measure index coverage, freshness, query latency, crawl errors, and resource consumption.
- Expand sources only after permission, safety, and capacity review.

## Explicit non-goals

- Claiming Google-scale or whole-internet coverage in the first release.
- Using a metasearch engine or external search API as the core results source.
- Scraping sites in violation of access controls, terms, or applicable law.
- Storing or redistributing complete copyrighted articles by default.
- Enabling paid plans, paid APIs, or recurring services without explicit approval.

## Acceptance criteria

- [ ] Source allowlist and publisher-removal process are documented.
- [ ] SSRF, redirect, robots, noindex, content-size, and crawl-rate protections have automated tests.
- [ ] The index is populated only from reviewed, permitted sources.
- [ ] Search queries are served by GAMGAM-owned code and index, with no external search-provider fallback.
- [ ] Arabic normalization and ranking have a regression test corpus.
- [ ] Results show original publisher/domain and link to the canonical source.
- [ ] Index deletion and recrawl behavior are tested.
- [ ] Free-tier capacity and operating limits are measured before choosing deployment topology.
- [ ] Mobile, desktop, RTL, accessibility, privacy, and low-bandwidth checks pass.
- [ ] Live-search claims are made only after successful deployment and real query verification.
