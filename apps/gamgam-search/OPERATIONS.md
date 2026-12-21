# GAMGAM Search — operational readiness runbook

## Current state

This runbook describes a **pre-production, non-crawling** service. The source registry must remain empty, the crawler control row must remain disabled, and no scheduled trigger may be attached until every gate below has been reviewed and explicitly approved.

No D1 database is provisioned or migrated by this repository change. No credentials, secrets, endpoints, alert destinations, or paid resources are created.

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

1. A dedicated GAMGAM Search D1 database exists, with migrations 0001–0003 reviewed and applied only after explicit approval.
2. A deployment adapter is proven compatible with the queue's SQL and D1 semantics using integration tests against the actual target runtime.
3. The crawler runs only in a runtime that guarantees DNS destination pinning and redirect revalidation. Ordinary unpinned fetch is prohibited.
4. The worker composes durable control, queue, host budget, robots policy, telemetry, and safe-fetch. The kill switch is checked before every outbound request.
5. A scheduled trigger is bounded (one job per invocation initially), has concurrency limits, and cannot bypass host budgets or control state.
6. Alert delivery, retention, backups, restore, operator access, and emergency-stop procedures are tested.
7. Source permissions, terms, robots rules, scope, rate limits, and removal handling are reviewed per publisher. Keep the source registry empty until then.
8. A no-network dry run and a controlled staging test pass; production enablement requires a separate explicit operator decision.

## Emergency stop

Set the singleton control row to disabled using the approved operator procedure. Confirm the worker reports `paused`, queued jobs remain queued, and no new outbound requests begin. Do not delete queued jobs as a substitute for stopping the worker.

## Recovery

Inspect only bounded event codes and aggregate queue counters. Requeue or discard jobs only through an audited operator action. Do not log raw URLs, request headers, page bodies, credentials, or full exception messages.

## Scale and cost

Start with one bounded worker and measured low-volume staging tests. Benchmark queue claim latency, host fairness, lock contention, and storage growth before selecting shards or adding workers. Do not enable paid Cloudflare features, create recurring services, or increase plan limits without explicit approval.
