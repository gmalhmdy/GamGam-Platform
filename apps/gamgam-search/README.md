# GAMGAM Search — owned engine foundation

This directory contains the executable foundation of the GAMGAM-owned web search engine. It is a distinct backend capability owned by GAMGAM Search, not a third-party metasearch wrapper.

## Implemented

- A deliberately empty source registry. No publisher or domain is implicitly approved for crawling.
- Strict HTTPS URL checks, rejection of IP literals/local hostnames/non-default ports/embedded credentials, and deterministic URL canonicalization.
- Exact-host source allowlisting with explicit permission, robots status, enabled state, and bounded crawl interval.
- Arabic-aware query normalization and tokenization while retaining original display text in records.
- A bounded, publisher-attributed index-record contract that rejects pages marked noindex.
- A Node.js HTTPS fetch adapter that resolves every hostname, rejects mixed or non-public DNS answer sets, pins the validated IP into the TLS connection, re-resolves and revalidates redirects, and enforces byte/time/content-type limits.
- A required per-host budget callback before robots and page requests.
- A D1-backed atomic per-host budget adapter and migration. A single conditional UPSERT claims a host slot across workers, applies the stricter of source interval, robots Crawl-delay, and global minimum, and allows only a bounded request group within one crawl operation (robots + page + redirects).
- A robots.txt parser and evaluator with user-agent group matching, Allow/Disallow precedence, wildcard/end-anchor support, Crawl-delay, and Sitemap collection.
- Automatic robots.txt retrieval before each page request, same-host HTTPS redirect checks, in-process caching, 404/410 allow behavior, 401/403 disallow-all behavior, and fail-closed handling for other errors.
- A durable single-job worker runner that checks the emergency control before claiming and again before processing, releases work without consuming an attempt when paused, and delegates page processing to the guarded fetch pipeline.
- Bounded structured telemetry in a separate D1 migration: event type, severity, allowlisted error code, job ID, timestamps, queue health counters, and automatic expiry; raw URLs, query strings, headers, and exception messages are never stored.
- A deterministic health-alert evaluator for stale enabled workers, queue backlog, dead-letter jobs, and recent errors; alert delivery is intentionally not configured.
- A pre-production operations runbook covering deployment gates, emergency stop, monitoring, and cost controls.
- Detection of page-level noindex/nofollow from meta robots and X-Robots-Tag.

## Security boundary — still not a live crawler

The safe-fetch adapter is a low-level Node.js transport module. The HTML extractor and crawl-to-index processor are implemented, including a tested composition helper that calls `fetchSafePage`; however, no runnable scheduled worker or compatible crawler runtime is deployed. The persistent index adapter and query handler exist as separate D1-backed components, and PR #169 has added a merged query-only Worker entry point. A dedicated free-tier staging D1 database (`gamgamsearchdb`) has been created manually. Migrations 0001–0003 were executed through the Cloudflare dashboard and migrations 0004–0005 are still pending confirmation. This is external staging state, not a production deployment: no page has been crawled or indexed by a live GAMGAM service, and no Worker is serving the API. Main UI support is optional/configurable but remains disabled because its API setting is blank. The source registry remains empty, so no site is currently approved for fetching through the product.

Robots policy is fetched and evaluated before each page request. Its cache is currently process-local and is not shared across workers. The staging D1 database has received migrations 0001 (host budgets), 0002 (crawler control and queue), and 0003 (worker telemetry) through the Cloudflare dashboard. Migrations 0004 (persistent page/term index) and 0005 (explicit NOT NULL enforcement for queue/event text primary keys) have not yet been confirmed as applied. These manual SQL executions are not evidence of a production binding or a deployed Worker. Before any future Wrangler-managed migration run, reconcile the migration ledger with the manually created schema to avoid treating already-created objects as untracked pending migrations. The adapters remain unbound to a deployed Worker; no scheduled trigger, deployed crawler worker, alert delivery, distributed robots cache, or live index pipeline exists.

The crawler safe-fetch adapter must run only in a Node.js runtime where HTTPS requests can use a custom pinned DNS lookup. Do not port it to a runtime whose network API cannot guarantee destination pinning, and do not replace it with an ordinary unpinned fetch call.

The source registry must stay empty until each publisher's permission, terms, and crawl scope have been reviewed. No unrestricted crawling is enabled. The migrations do not provision or bind a Cloudflare D1 database; apply them only to a dedicated GAMGAM Search database after explicit deployment approval. Keep the control row disabled until a reviewed production runbook, monitoring, and operator authorization exist.

## Scaling direction

Keep crawler workers stateless and schedulable, partition index storage, and scale query serving independently. Select storage only after measured benchmarks. This foundation provisions no Cloudflare resources, paid plans, API subscriptions, or recurring costs.

## Verify

Run from repository root:

    node --test apps/gamgam-search/tests/*.test.js

The queue and telemetry adapters are constructed with the dedicated GAMGAM Search D1 binding. The single-job runner receives the queue, telemetry adapter, and a page processor that must call `fetchSafePage` with `queue.readControl`; do not replace durable control with a process-local flag. The queue remains paused until the singleton control row is deliberately enabled by an authorized operator. Do not attach a scheduled trigger or deploy this runner before the production runtime, DNS-pinning transport, monitoring alerts, and operational runbook are reviewed.

Migration sequence for a fresh dedicated GAMGAM Search database is 0001, 0002, 0003, 0004, then 0005. Migration 0005 rebuilds the queue and telemetry tables while preserving rows and indexes, adding explicit NOT NULL constraints to their text primary keys. Migration 0002 is required for the crawler control and durable queue; do not skip it. The existing `gamgamsearchdb` staging database has 0001–0003 executed manually and 0004–0005 pending confirmation. Do not replay these blindly or treat dashboard SQL execution as Wrangler migration bookkeeping.

    apps/gamgam-search/migrations/0001_host_crawl_budgets.sql
    apps/gamgam-search/migrations/0002_crawler_control_and_queue.sql
    apps/gamgam-search/migrations/0003_search_worker_telemetry.sql
    apps/gamgam-search/migrations/0004_persistent_search_index.sql
    apps/gamgam-search/migrations/0005_explicit_text_primary_key_not_null.sql

`src/query-worker.js` is the query-only Worker entry point. It mounts `createSearchApi` with `env.GAMGAM_SEARCH_DB` and `env.ALLOWED_ORIGINS`; it fails closed with HTTP 503 when the D1 binding is absent. The entry point uses CommonJS modules. For Cloudflare Workers, pin a compatibility date of `2026-11-17` or later to use the current JavaScript module registry; Node.js compatibility is enabled by default for dates on or after `2026-08-04`. Confirm the deployed Worker configuration and test the entry point in the actual Workers runtime before any rollout. Configure a dedicated `GAMGAM_SEARCH_DB` D1 binding and a comma-separated exact-origin `ALLOWED_ORIGINS` value. Do not deploy or expose it until the dedicated database has been approved and migrations 0001–0004 have been applied, exact origins and abuse controls are configured, and a real D1 staging test passes.

This entry point does not import or run the crawler. The crawler's DNS-pinning transport remains incompatible with the current Workers network contract and must be handled separately.

Operational readiness and alert thresholds are documented in `apps/gamgam-search/OPERATIONS.md`. The alert policy is a pure evaluator and does not send notifications.

See [STATUS.md](./STATUS.md) for the current repository review, merged PR evidence, production blockers, test boundaries, and the next engineering sequence.
