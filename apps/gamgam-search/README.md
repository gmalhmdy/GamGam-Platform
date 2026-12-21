# GAMGAM Search — owned engine foundation

This directory is the first executable foundation of the GAMGAM-owned web search engine. It is a distinct backend capability owned by GAMGAM Search, not a third-party metasearch wrapper.

## Implemented

- A deliberately empty source registry. No publisher/domain is implicitly approved for crawling.
- Strict HTTPS URL syntax checks and deterministic canonicalization.
- Exact-host source allowlisting; a source must have documented permission approval, an allowed robots state, an enabled status, and a bounded crawl interval.
- Arabic-aware query normalization and tokenization while retaining original display text in records.
- A bounded, publisher-attributed index-record contract that rejects pages marked noindex.
- A Node.js-only safe-fetch adapter with DNS resolution, rejection of mixed public/private DNS answer sets, pinned destination lookup for the HTTPS socket, fresh validation on every redirect, exact-host re-approval after redirects, response byte/time/content-type limits, and a required per-host budget callback.
- Detection of page-level X-Robots-Tag and HTML robots meta directives.

## Critical limits — still not a live crawler

The safe-fetch adapter is a transport primitive, not a production crawler. It has not been connected to a queue, scheduler, durable host-budget store, robots.txt retrieval/cache/parser, HTML extraction pipeline, persistent index, or query API. No live fetch is started by tests. The host-budget callback must be backed by a durable shared limiter before multi-worker crawling; an in-memory counter is not sufficient.

The adapter is Node.js-specific because it uses a custom HTTPS DNS lookup to pin the validated address. Do not replace it with Workers native fetch unless the runtime can prove equivalent DNS pinning and redirect control. This implementation is not deployed to Cloudflare Workers.

Before any production crawl, add and test robots.txt retrieval and RFC-compatible policy evaluation, persistent crawl budgets, queue backpressure/retries/dead letters, global kill switch, HTML parser/extractor, canonical/noindex/nofollow handling, and observability. Verify publisher permission and site terms; the registry remains empty until review. Never crawl an unapproved host.

The DNS policy is deliberately conservative. If any DNS answer is non-public, the entire resolution is rejected. Every redirect is re-resolved and re-approved before another connection. The transport sends identity encoding and enforces a response byte cap and timeout.

## Scaling direction

Keep crawler workers stateless and schedulable, host budgets durable and shared, index partitions independently scalable, and query serving separate from ingestion. Select storage only after measured throughput/latency benchmarks. This work provisions no Cloudflare resources, paid plans, API subscriptions, or recurring costs.

## Verify

Run from repository root:

    node --test apps/gamgam-search/tests/*.test.js
