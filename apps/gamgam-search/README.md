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
- A robots.txt parser and evaluator with user-agent group matching, Allow/Disallow precedence, wildcard/end-anchor support, Crawl-delay, and Sitemap collection.
- Automatic robots.txt retrieval before each page request, same-host HTTPS redirect checks, in-process caching, 404/410 allow behavior, 401/403 disallow-all behavior, and fail-closed handling for other errors.
- Detection of page-level noindex/nofollow from meta robots and X-Robots-Tag.

## Security boundary — still not a live crawler

The safe-fetch adapter is a low-level Node.js transport module. It is not connected to a scheduler, durable queue, index store, extraction pipeline, or public search API. The source registry remains empty, so no site is currently approved for fetching through the product.

Robots policy is fetched and evaluated before each page request. Its cache is currently process-local and not shared across workers. Crawl-delay is passed to the required host-budget callback; the production implementation of that callback must enforce the delay and persist shared per-host budgets. A durable/shared budget, emergency kill switch, scheduler, retry/dead-letter handling, and monitoring are still required before production crawling.

The adapter must run only in a Node.js runtime where HTTPS requests can use a custom pinned DNS lookup. Do not port it to a runtime whose network API cannot guarantee destination pinning, and do not replace it with an ordinary unpinned fetch call.

The source registry must stay empty until each publisher's permission, terms, and crawl scope have been reviewed. No unrestricted crawling is enabled.

## Scaling direction

Keep crawler workers stateless and schedulable, partition index storage, and scale query serving independently. Select storage only after measured benchmarks. This foundation provisions no Cloudflare resources, paid plans, API subscriptions, or recurring costs.

## Verify

Run from repository root:

    node --test apps/gamgam-search/tests/*.test.js
