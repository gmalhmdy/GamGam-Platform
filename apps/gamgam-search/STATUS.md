# GAMGAM Search — current implementation and readiness

- **Review date:** 2026-12-27
- **Repository:** `gmalhmdy/GamGam-Platform`
- **Reviewed branch:** `main`
- **Reviewed commit:** `10fa30ebdef9908d443e9e0d2f4a835e0e987a93`
- **Decision reference:** [ADR 0005 — GAMGAM-owned web search engine](../../docs/decisions/0005-gamgam-owned-search-engine.md)
- **Runtime decision:** [ADR 0006 — crawler runtime and DNS-pinning boundary](../../docs/decisions/0006-gamgam-search-crawler-runtime-boundary.md)

## Implementation update — PR candidate

A follow-on implementation branch, `feat/gamgam-search-persistent-index-api`, adds the first persistent index and query-service code:

- Migration `0004_persistent_search_index.sql` creates the public page metadata table and normalized term table.
- `src/d1-search-index.js` adds atomic D1 upsert, canonical URL deduplication, and page/source removal operations.
- `src/html-metadata.js` extracts bounded title, description, language, and same-host canonical URL metadata from HTML.
- `src/crawl-index-processor.js` validates the source, skips noindex pages, and passes attributed metadata to the index adapter. Its `createSafeCrawlIndexProcessor` helper composes with `fetchSafePage` and requires durable crawler-control and host-budget callbacks.
- `src/search-query.js` adds Arabic-aware all-term matching, deterministic title-weighted ranking, language filtering, and bounded pagination.
- `src/search-api.js` adds a testable HTTP handler for `POST /v1/search` and `GET /health`, with exact-origin CORS, no-store responses, and query text in a JSON body.
- GAMGAM Main now has optional API client support, safe result rendering, and pagination. The meta setting is blank by default, preserving the current local-news fallback until an API is actually deployed.
- `tests/search-index-api.test.js` covers index writes, term replacement, search, removal, API responses, and origin policy. The D1 SQLite compatibility harness includes migration 0004.

**This is code in an unmerged PR candidate, not a deployed service.** The migration has not been applied to D1, no page has been crawled or indexed in production, the API has no Worker entry point or deployment binding, and the Main API setting remains disabled. No private product adapters are connected. GitHub Actions results must be checked before calling these changes tested.

## Executive status

**Status: pre-production foundation only. GAMGAM does not yet provide live, general web search.**

The repository contains meaningful security, crawl-policy, queue, host-budget, telemetry, persistent-index, and query-service foundations. However, the end-to-end path required for a working search engine is not complete: there is no populated approved source registry, no deployed crawler, no D1 index deployment, no deployed query API, and no verified integration of the main search box with an owned web-search service.

The existing GAMGAM Main search box filters news cards already loaded into the page. Its UI explicitly states that broad web search has not been connected. This must not be described as live web search.

## What is present in the repository

The following are confirmed in the reviewed `apps/gamgam-search` implementation:

- URL syntax validation and canonicalization, including HTTPS-only policy and rejection of embedded credentials, IP literals, local names, and non-default ports.
- Exact-host source registry validation, including publisher, language, permission status, robots status, enabled/paused state, and bounded crawl intervals.
- Robots policy parsing and evaluation, including allow/disallow precedence, crawl delay, sitemap collection, and fail-closed handling for relevant errors.
- A Node.js HTTPS safe-fetch adapter designed to validate DNS answers, pin the selected public address, preserve TLS hostname verification, and revalidate redirects.
- Per-host crawl budget adapter and SQL migration.
- Durable crawl queue, lease/reclaim handling, and emergency control/kill-switch logic.
- Bounded structured telemetry and a health-alert evaluator. The evaluator does not itself deliver notifications.
- Arabic-aware query normalization/tokenization foundations.
- A bounded index-record validation contract with canonical URL, title, publisher, source ID, language, excerpt, and timestamps.
- Tests for individual policies/adapters and a Node.js 24 SQLite compatibility harness for the queue, host budget, telemetry, and worker composition.

These components are a foundation; their presence does not establish a deployed or operational search service.

## Confirmed gaps

| Capability | Current evidence | Readiness |
|---|---|---|
| Approved crawl sources | `source-registry.json` has an empty `sources` array | Not configured |
| Crawler transport | Node.js safe-fetch module exists; not deployed | Not running |
| Durable queue/control | Adapters and migrations exist; no production binding | Not deployed |
| Host budget and telemetry | Adapters/migrations exist; no production D1 database is provisioned or migrated | Not deployed |
| Page extraction pipeline | Safe-fetch-to-index composition helper and metadata extractor are implemented; no live crawler or production pipeline is deployed | Pre-production code |
| Persistent searchable page index | D1 schema and adapter are merged; no database is migrated or connected | Implemented in repository; not deployed |
| Query API and ranking | D1 query service and HTTP handler are merged; query-only Worker entry point is proposed in PR #169 | API implemented; Worker entry point under review |
| Main web-search integration | Main app supports the future API when an explicit HTTPS endpoint is configured; setting is blank | UI code only |
| Product-wide integration | No verified common search integration across GAMGAM products | Not connected |
| Live operation and monitoring | No scheduled crawler, production alert delivery, or live crawl evidence | Not deployed |

## Runtime compatibility blocker

The current safe-fetch transport depends on Node.js DNS lookup and a custom HTTPS lookup callback to pin the validated destination IP. The repository's ADR 0006 records that Cloudflare Workers' current Node compatibility implementation does not provide the required `dns.lookup` and custom request `lookup` behavior.

**Do not deploy the crawler unchanged to Cloudflare Workers. Do not replace destination pinning with an ordinary unpinned Fetch request or a DNS preflight followed by Fetch.** That would remove a core SSRF/DNS-rebinding protection.

A target runtime and its database/data-plane connection must be selected and tested separately. No paid runtime or recurring service is approved by this status document.

## Test evidence

- PR [#138](https://github.com/gmalhmdy/GamGam-Platform/pull/138) is merged.
- Its reported GitHub checks completed successfully: Foundation checks, GAMGAM Search tests, and Security baseline checks.
- The repository documents the command:
  `node --test apps/gamgam-search/tests/*.test.js`
- The runtime compatibility harness command is:
  `node --test apps/gamgam-search/tests/d1-runtime-compatibility.test.js`

**Test boundary:** the SQLite harness is not a Cloudflare D1 deployment test. It does not prove Workers compatibility, distributed D1 behavior, production concurrency, or a live crawler. Passing tests must not be represented as proof of production readiness.

## Required implementation sequence

1. **Complete the crawl-to-index pipeline:** connect safe page fetching, permitted content extraction, canonicalization, deduplication, and the new D1 index adapter; define retention and source-revocation behavior.
2. **Validate and deploy the owned query service:** mount the new D1 query handler in a reviewed Worker/runtime entry point, configure exact origins and abuse controls, then verify it against a migrated staging database and only then set the Main portal API URL.
3. **Integrate the main search UI:** replace local-news-only search behavior with the owned query API while retaining a clear distinction between news filtering and full web search until end-to-end verification passes.
4. **Connect GAMGAM products through controlled adapters:** expose only the content each product is authorized to share. Private Mail, account, and user files must remain owner-scoped and require the current user's authorization; a global search must never expose another user's private content.
5. **Resolve and test the crawler runtime:** prove DNS destination pinning, TLS hostname verification, redirect revalidation, durable queue/control, and database connectivity in the actual target runtime. Run no-network tests first, then a controlled staging test.
6. **Approve sources individually:** keep the registry empty until publisher permission, terms, robots directives, scope, rate limits, and removal procedures are reviewed. Start with a controlled pilot; global/multilingual architecture is the target, not a claim of whole-internet coverage.
7. **Verify operations and quality:** test Arabic query cases, spelling variants, duplicates, stale and removed pages, malicious URLs/content, empty results, pagination, mobile/RTL/accessibility, privacy, low bandwidth, monitoring, recovery, and measured capacity.

## Safety, privacy, and cost constraints

- Keep the source registry empty and crawler control disabled until the required reviews and explicit operator approval are complete.
- Do not crawl sites without reviewed permission/scope or contrary to applicable law, site terms, or robots directives.
- Do not store or republish full protected articles by default; retain only the discovery fields and permitted excerpts defined by ADR 0005.
- Do not forward user queries to an external search engine as a substitute for GAMGAM's owned index.
- Keep private product data isolated by account and enforce authorization on every query.
- Do not provision paid infrastructure, enable billing, purchase APIs, or create recurring costs without separate explicit approval.
- Do not claim live web search, global coverage, or product-wide integration until deployed end-to-end tests and real query verification demonstrate it.

## Current release statement

GAMGAM Search has a pre-production foundation plus an unmerged implementation candidate for persistent indexing and querying. It is **not yet a live general web search engine**, and it is **not yet the shared search service for every GAMGAM product**. The next engineering milestone is the crawl-to-index pipeline, runtime/deployment validation, and then main UI/product integration.


## Implementation update after PR #167 and query Worker milestone

This section supersedes earlier statements in this document that described the persistent index and query handler as an unmerged candidate.

- PR #167 was merged into `main` as merge commit `983fe3f`. The persistent index migration 0004, D1 index adapter, HTML metadata extraction, crawl-to-index composition helper, query service, HTTP API, and optional Main client support are now part of the default branch.
- Open PR #169 on branch `feat/gamgam-search-query-worker-entrypoint` proposes `src/query-worker.js` as a query-only Worker entry point and `tests/query-worker.test.js`. It delegates to the existing API handler, fails closed if `GAMGAM_SEARCH_DB` is absent, and does not import the crawler transport.
- The Worker entry point expects the `nodejs_compat` flag, a dedicated `GAMGAM_SEARCH_DB` binding, and an exact-origin `ALLOWED_ORIGINS` configuration. No Worker configuration containing a made-up database ID is committed.
- This milestone does not create a D1 database, apply migrations, set secrets or variables, configure DNS, deploy a Worker, populate the source registry, enable the crawler, or set the Main portal API endpoint.
- Proposed Query Worker tests cover missing-binding fail-closed behavior, D1 health readiness, and exact-origin CORS rejection. At the time of this update, GitHub Actions had not yet reported runs for the PR head; do not mark the branch as passing until those checks complete.

**Current release statement:** the persistent index and query-only Worker entry point exist in repository code, but there is still no deployed query service, migrated D1 database, indexed live web page, approved crawl source, or product-wide search integration. The crawler runtime/DNS-pinning blocker remains unresolved. Do not describe GAMGAM Search as live general web search until a separately approved staging deployment and end-to-end evidence exist.
