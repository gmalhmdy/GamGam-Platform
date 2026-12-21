# GAMGAM Search — owned engine foundation

This directory is the first executable foundation of the GAMGAM-owned web search engine. It is a distinct backend capability owned by GAMGAM Search, not a third-party metasearch wrapper.

## Implemented in this foundation

- A deliberately empty source registry. No publisher/domain is implicitly approved for crawling.
- Strict HTTPS URL syntax checks, rejection of IP literals/local hostnames/non-default ports/embedded credentials, and deterministic URL canonicalization.
- Exact-host source allowlisting; a source must have documented permission approval, an allowed robots state, an enabled status, and a bounded crawl interval.
- Arabic-aware query normalization and tokenization while retaining original display text in records.
- A bounded, publisher-attributed index-record contract that rejects pages marked noindex.

## Security boundary — not a crawler yet

These modules do not make network requests and do not implement a crawler, robots.txt retrieval, DNS resolution, indexing storage, or a query API. Do not add a fetch loop on top of URL parsing alone.

Before any network request, a future fetch adapter MUST resolve DNS, reject all private/loopback/link-local/reserved IPv4 and IPv6 answers, pin the validated destination for the connection, and repeat the complete validation for every redirect. This is required to prevent SSRF and DNS-rebinding attacks. It must also enforce response byte/time/content-type limits, per-host crawl budgets, robots/noindex policy, and a kill switch. Network fetching is intentionally not enabled by this first foundation.

The initial registry is empty until each publisher's permission, terms, robots directives, and crawl budget have been reviewed. No unrestricted crawling is enabled.

## Scaling direction

The contracts are provider-neutral and keep source policy, URL policy, language normalization, and index records separate. Future crawler workers must be stateless and schedulable; index storage must be partitionable; query serving must scale independently. Storage adapters can be replaced after measured benchmarks. This commit provisions no Cloudflare resources, paid plans, API subscriptions, or recurring costs.

## Verify

Run from repository root:

    node --test apps/gamgam-search/tests/*.test.js
