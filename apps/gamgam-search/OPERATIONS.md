# GAMGAM Search — operational readiness runbook

## Current state

This runbook describes a **pre-production, non-crawling** service. The source registry must remain empty, the crawler control row must remain disabled, and no scheduled trigger may be attached until every gate below has been reviewed and explicitly approved.

A dedicated free-tier staging D1 database (`gamgamsearchdb`) was created manually outside this repository change. Migrations 0001–0003 were executed through the Cloudflare dashboard; migrations 0004–0005 remain pending confirmation. This does not create a production database binding or deploy a Worker. No credentials, secrets, endpoints, alert destinations, or paid resources are created by this repository change.

**Crawler runtime boundary:** the current safe-fetch transport depends on Node.js DNS `lookup` and a custom HTTPS `lookup` callback to pin the destination IP. The crawler must not be deployed to Cloudflare Workers or changed to ordinary unpinned Fetch. See [ADR 0006](../../docs/decisions/0006-gamgam-search-crawler-runtime-boundary.md).

## Health checks and alert policy

Use `createD1SearchTelemetry(db).readHealth()` to obtain the minimal health snapshot, then pass it to `evaluateSearchHealth(snapshot, { now })`.

Default alert thresholds:
- Enabled worker heartbeat older than 5 minutes: critical.
- At least 500 queued jobs: warning.
- At least 1 dead-letter job: warning.
- Error event within the last 10 minutes: error.
- A deliberately paused crawler is not a heartbeat failure.

The evaluator is pure and does not deliver notifications. Before production, configure an operator-owned alert destination and test delivery, deduplication, escalation, and recovery. Never include source URLs, query strings, response bodies, credentials, or raw exception messages in alert payloads.

## Mandatory production gates

1. A dedicated GAMGAM Search D1 database exists, with migrations 0001–0005 reviewed and applied only after explicit approval. The current free-tier staging database has 0001–0003 executed manually; 0004–0005 are still pending confirmation. Migration 0004 creates the page metadata and normalized term tables. Reconcile any manually executed schema with the migration ledger before switching to Wrangler-managed deployments.
2. A deployment adapter is proven compatible with the queue's SQL and D1 semantics using integration tests against the actual target runtime.
3. The crawler runs only in a runtime that guarantees DNS destination pinning and redirect revalidation. Cloudflare Workers' current network API does not satisfy the existing custom-lookup contract.
4. The worker composes durable control, queue, host budget, robots policy, telemetry, and safe-fetch. The kill switch is checked before every outbound request.
5. A scheduled trigger is bounded (one job per invocation initially), has concurrency limits, and cannot bypass host budgets or control state.
6. Alert delivery, retention, backups, restore, operator access, and emergency-stop procedures are tested.
7. Source permissions, terms, robots rules, scope, rate limits, and removal handling are reviewed per publisher. Keep the source registry empty until then.
8. A no-network dry run and a controlled staging test pass; production enablement requires a separate explicit operator decision.
9. The query API is mounted only after the dedicated D1 binding is verified. It accepts search queries through `POST` JSON bodies so query text is not placed in URL paths; configure `ALLOWED_ORIGINS` as an exact comma-separated origin allowlist and never use a wildcard. Add request-rate/abuse controls before public exposure, and keep query responses `no-store`.
10. Configure the GAMGAM Main `meta[name="gamgam-search-api"]` value only after the Worker is deployed and verified. Keep it empty until then; the portal will continue to use its existing local-news search.
11. The runtime provider, data-plane connection, availability, and recurring costs are evaluated and approved separately. Do not provision a paid service by implication.

## Emergency stop

Set the singleton control row to disabled using the approved operator procedure. Confirm the worker reports `paused`, queued jobs remain queued, and no new outbound requests begin. Do not delete queued jobs as a substitute for stopping the worker.

## Recovery

Inspect only bounded event codes and aggregate queue counters. Requeue or discard jobs only through an audited operator action. Do not log raw URLs, request headers, page bodies, credentials, or full exception messages.

## Scale and cost

Start with one bounded worker and measured low-volume staging tests. Benchmark queue claim latency, host fairness, lock contention, and storage growth before selecting shards or adding workers. Do not enable paid Cloudflare features, create recurring services, or increase plan limits without explicit approval.

## Query-only Worker entry point (merged; no deployment performed)

PR #169 merged `src/query-worker.js`, which mounts the existing `createSearchApi` handler and deliberately does not import the crawler transport.

The entry point uses CommonJS modules. For Cloudflare Workers, pin a compatibility date of `2026-11-17` or later to use the current JavaScript module registry. Node.js compatibility is enabled by default for compatibility dates on or after `2026-08-04`; older dates require the documented compatibility flag. See [Cloudflare Node.js compatibility](https://developers.cloudflare.com/workers/runtime-apis/nodejs/) and [compatibility flags](https://developers.cloudflare.com/workers/configuration/compatibility-flags/). The repository has not yet been validated against an actual deployed Worker runtime.

Before a future staging deployment, an operator must explicitly approve and provision a dedicated D1 database, apply migrations 0001–0005 to that database, and configure these Worker settings:

- Compatibility date: `2026-11-17` or later (required for the current module registry used by the CommonJS entry point).
- D1 binding: `GAMGAM_SEARCH_DB`, pointing only to the dedicated GAMGAM Search database.
- Variable: `ALLOWED_ORIGINS`, a comma-separated list of exact HTTPS origins; never use `*`.

The Worker returns 503 when the D1 binding is absent. The HTTP handler rejects unlisted browser origins and keeps responses `no-store`. This is not a substitute for request-rate/abuse controls at the edge. Add and test those controls before public exposure.

Do not attach a crawler schedule, populate the source registry, enable the crawler control row, deploy a crawler, or configure the Main portal API URL as part of this query-only milestone. First verify the query Worker against a dedicated staging D1 database after explicit operator approval. No database, secret, DNS record, binding, or deployed Worker is created by these repository changes.
