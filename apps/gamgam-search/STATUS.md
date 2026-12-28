# GAMGAM Search — current implementation and readiness

- **Review date:** 2026-12-28
- **Repository:** `gmalhmdy/GamGam-Platform`
- **Reviewed branch:** `main`
- **Reviewed commit:** `daea814805f1a9a0f205f5784677fd4f6e21fa55`
- **Merged milestones:** [PR #167](https://github.com/gmalhmdy/GamGam-Platform/pull/167), [PR #169](https://github.com/gmalhmdy/GamGam-Platform/pull/169)
- **Decision reference:** [ADR 0005 — GAMGAM-owned web search engine](../../docs/decisions/0005-gamgam-owned-search-engine.md)
- **Crawler runtime decision:** [ADR 0006 — crawler runtime and DNS-pinning boundary](../../docs/decisions/0006-gamgam-search-crawler-runtime-boundary.md)

## Executive status

**Status: query-service code is merged; live search is not deployed. GAMGAM does not yet provide live, general web search.**

The repository contains a security-conscious crawl foundation, persistent-index schema and adapter, HTML metadata extraction, a query service/API, and a query-only Worker entry point. PR #169 is merged. GitHub Actions for merge commit `daea814` completed successfully: Search/news tests, repository hygiene, foundation checks, portal preview build, and portal preview deployment job.

These checks validate repository automation and test suites; they do not mean that a production D1 database or query Worker has been deployed or exercised against live Cloudflare infrastructure. A separate free-tier staging D1 database (`gamgamsearchdb`) was created manually; migrations 0001–0003 were executed through the dashboard, while 0004–0005 remain pending confirmation.

The GAMGAM Main search box still uses its local-news fallback because its owned-search API setting is blank. There is no live indexed web corpus, approved source registry, or product-wide search integration.

## Implemented in the repository

- Strict HTTPS URL validation and canonicalization; reject IP literals, local names, embedded credentials, and non-default ports.
- Exact-host source registry validation with explicit publisher permission, robots status, enabled state, and bounded crawl interval.
- Robots policy parser/evaluator with allow/disallow precedence, crawl delay, sitemap collection, and fail-closed handling.
- Node.js HTTPS safe-fetch adapter designed to validate DNS answers, pin the selected public IP into TLS, preserve hostname verification, and revalidate redirects.
- Durable crawl queue, lease/reclaim, emergency control/kill switch, per-host budget adapter, and bounded telemetry/health evaluator.
- Arabic-aware query normalization/tokenization.
- Migration `0004`, D1 page/term index adapter, bounded HTML metadata extraction, and safe crawl-to-index composition helper.
- D1-backed query service and HTTP API: `POST /v1/search`, `GET /health`, exact-origin CORS, bounded JSON input, and `no-store` responses.
- Optional GAMGAM Main API client support; it remains disabled until an explicit HTTPS endpoint is configured.
- Query-only Worker entry point at `apps/gamgam-search/src/query-worker.js`. It mounts the existing API handler, fails closed with 503 when `GAMGAM_SEARCH_DB` is absent, and does not import the crawler transport.
- Query Worker tests for missing D1 binding, health readiness with a responding mock binding, and rejection of unapproved CORS origins.

## GitHub verification — merge commit daea814

All five check runs completed successfully:

| Check | Result |
|---|---|
| Test GAMGAM Search and news feed | Success |
| Check repository hygiene | Success |
| Validate repository foundation | Success |
| Build and upload combined portal preview | Success |
| Deploy combined portal preview | Success |

The portal preview workflow's successful job is a GitHub Actions preview/deployment workflow result. It is not evidence that the Search Worker or a D1 database was deployed.

## Confirmed production gaps

| Capability | Current evidence | Readiness |
|---|---|---|
| Approved crawl sources | `source-registry.json` has an empty `sources` array | Not configured |
| Crawler transport | Node.js safe-fetch module exists; not deployed | Not running |
| Durable queue/control | Adapters and migrations exist; no production binding | Not deployed |
| Host budget and telemetry | Dedicated staging D1 exists; migrations 0001–0003 executed manually; migrations 0004–0005 pending; no production Worker binding | Staging schema only; not deployed |
| Persistent searchable page index | D1 schema and adapter are merged; migrations 0004–0005 are pending confirmation on staging; no pages indexed | Implemented in repository; not deployed |
| Query API | Handler and query-only Worker entry point are merged | Code complete; runtime deployment unverified |
| Main web-search integration | Main app supports future API when explicit HTTPS endpoint is configured; setting is blank | Not connected |
| Product-wide integration | No verified common search integration across GAMGAM products | Not connected |
| Live operation and monitoring | No Search Worker deployment, scheduled crawler, production alert delivery, or live crawl evidence | Not deployed |

## Runtime boundaries

### Query-only Worker

The query-only Worker uses CommonJS `require()` to load repository modules. Cloudflare's current JavaScript module registry supports CommonJS modules; the new registry is the default for compatibility dates on or after 2026-11-17. Node.js compatibility is enabled by default for compatibility dates on or after 2026-08-04. A future Worker configuration must pin a compatible date (at least 2026-11-17), and the entry point must still be validated in the actual Workers runtime before deployment. See [Cloudflare Node.js compatibility](https://developers.cloudflare.com/workers/runtime-apis/nodejs/) and [compatibility flags](https://developers.cloudflare.com/workers/configuration/compatibility-flags/).

The Worker also requires a dedicated `GAMGAM_SEARCH_DB` D1 binding and an exact-origin `ALLOWED_ORIGINS` value. No Wrangler configuration, database ID, binding, secret, DNS record, or deployment was created by PR #169.

### Crawler

The crawler's safe-fetch transport has a separate security requirement: Node.js DNS lookup and a custom HTTPS lookup callback to pin the validated destination IP and revalidate redirects. Do not deploy the crawler unchanged to Cloudflare Workers. Do not replace destination pinning with ordinary unpinned Fetch or DNS preflight followed by Fetch. The query-only Worker does not solve this crawler-runtime boundary.

## Test evidence and limits

- PR #138, #167, and #169 are merged.
- All five GitHub Actions check runs on merge commit `daea814` succeeded.
- The repository's documented full test command is:
  `node --test apps/gamgam-search/tests/*.test.js`
- The SQLite compatibility harness tests SQL/adapters using Node.js SQLite; it is not a Cloudflare D1 deployment test.
- Query Worker CI tests use a mock D1 binding. They do not prove a real Cloudflare Workers + D1 integration.

Passing repository checks must not be represented as proof of production readiness.

## Required next sequence

1. **Validate the query-only Worker in Cloudflare's actual runtime** with a dedicated staging D1 database, after explicit approval to create that database and apply migrations 0001–0005.
2. Add and test edge request-rate/abuse controls and exact HTTPS origin configuration before any public query endpoint is exposed.
3. Verify health and real search queries against the migrated staging D1 database; test missing binding, unavailable database, CORS, malformed input, pagination, Arabic matching, and no-store behavior.
4. Only after staging passes, propose a separate explicit deployment decision for a production Worker and the Main portal API URL. Keep the Main endpoint blank until then.
5. Resolve and test the crawler runtime independently: prove DNS destination pinning, TLS hostname verification, redirect revalidation, durable queue/control, and database connectivity in the actual target runtime.
6. Keep the source registry empty until publisher permission, terms, robots directives, scope, rate limits, and removal procedures are reviewed individually.
7. Connect GAMGAM products only through controlled adapters. Private Mail, account, and user files must remain owner-scoped and must never leak into public web search.

## Safety, privacy, and cost constraints

- Keep the source registry empty and crawler control disabled until required reviews and explicit operator approval are complete.
- Do not crawl sites without reviewed permission/scope or contrary to applicable law, site terms, or robots directives.
- Do not store or republish full protected articles by default; retain only discovery fields and permitted excerpts.
- Do not forward user queries to an external search engine as a substitute for GAMGAM's owned index.
- Keep private product data isolated by account and enforce authorization on every query.
- Do not provision paid infrastructure, enable billing, purchase APIs, or create recurring costs without separate explicit approval.
- Do not claim live web search, global coverage, or product-wide integration until deployed end-to-end tests and real query verification demonstrate it.

## Current release statement

GAMGAM Search has a substantial pre-production code foundation and a merged query-only Worker entry point. **It is not yet a live general web search engine and is not yet the shared search service for every GAMGAM product.** The next safe milestone is confirming migrations 0004–0005 on the existing staging D1, reconciling migration bookkeeping, and then performing real Cloudflare Worker runtime verification. Crawler deployment remains a separate unresolved runtime/security decision.
