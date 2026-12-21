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
3. The target architecture is global from day one: multi-country, multilingual, and capable of expanding its crawl and index horizontally. The initial live crawl may begin with a controlled set of reviewed sources to validate safety and capacity, but this is an operational rollout sequence—not a geographic or product limit. The design must support adding regions, languages, source groups, crawler workers, index partitions, and query capacity without replacing the core engine. Never claim whole-internet coverage until measured.
4. Search results store and display only information needed for discovery: canonical URL, page title, publisher/domain, permitted short excerpt or generated snippet, language, crawl/index timestamps, and safe ranking signals. Do not republish full protected articles or restricted content.
5. Crawling must respect applicable law, site terms, robots directives, publisher permissions, rate limits, and noindex/nofollow signals. A source can be paused or removed promptly.
6. The crawler must defend against SSRF and hostile content: resolve and validate public destinations, block private/loopback/link-local/reserved IP ranges, revalidate redirects, restrict schemes and ports, cap response size and duration, accept only approved content types, and never execute crawled scripts.
7. URL handling must normalize canonical URLs, remove tracking parameters where safe, detect duplicates, and avoid crawl traps, unbounded query URLs, and repeated pagination.
8. Arabic search quality is a first-class requirement: normalize common Arabic letter variants and diacritics for matching while preserving the original title for display; add tested tokenization, stop-word handling, and ranking improvements incrementally.
9. No paid search provider, subscription, or recurring infrastructure cost is authorized by this decision. Do not enable billing or move to a paid Cloudflare plan without separate explicit approval.
10. Cloudflare Workers, D1, R2, and Queues may be evaluated as components, but no single service is assumed to support large-scale web indexing. Design for horizontal scale: stateless crawl workers; durable crawl scheduling; partitionable/shardable index storage; independently scalable query serving; cache layers; backpressure; retry/dead-letter handling; and observable capacity limits. Keep storage and indexing interfaces replaceable so the engine can migrate or add infrastructure as scale requires. Benchmark free-tier limits and real workload performance before deployment. No paid tier or recurring cost may be enabled without explicit approval.
11. GAMGAM Main must clearly distinguish local news filtering from full web search until the owned index is deployed and verified. Never label a prototype, empty index, or static sample as live web search.

## Initial implementation stages

### Stage 1 — globally extensible foundation
- Define source registry and allowlist with publisher, domain, language, permission/robots status, crawl interval, and enabled/paused state.
- Implement URL validation, robots policy, per-host crawl limits, redirect checks, response limits, canonicalization, and deduplication.
- Validate with a small, explicitly approved pilot corpus across representative domains; keep the architecture region- and language-neutral and do not launch an unrestricted crawler.

### Stage 2 — owned index and query service
- Define index records and retention/deletion rules.
- Implement indexing and Arabic-aware query normalization.
- Provide a GAMGAM-owned search API with pagination, safe snippets, source attribution, and deterministic baseline ranking.
- Do not send user queries to third-party search providers or analytics services.

### Stage 3 — product integration and quality gates
- Connect the GAMGAM Search interface to the owned API only after end-to-end tests pass.
- Test Arabic queries, spelling variants, duplicate pages, stale pages, removed pages, empty results, malicious URLs/content, rate limits, and low-bandwidth mobile behavior.
- Measure index coverage, freshness, query latency, crawl errors, and resource consumption.
- Expand countries, languages, and source groups after permission, safety, and capacity review; add crawler and index capacity horizontally as measured demand grows.

## Explicit non-goals

- Claiming Google-scale or whole-internet coverage before it is demonstrably achieved.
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
- [ ] Global, multi-language architecture and horizontal scaling boundaries are documented.
- [ ] Free-tier capacity and operating limits are measured before choosing deployment topology; scaling beyond them requires explicit cost approval.
- [ ] Mobile, desktop, RTL, accessibility, privacy, and low-bandwidth checks pass.
- [ ] Live-search claims are made only after successful deployment and real query verification.
