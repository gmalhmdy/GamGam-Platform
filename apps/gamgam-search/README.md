# GAMGAM Search — owned engine foundation

This directory contains the first executable foundation of the GAMGAM-owned web search engine. It is a distinct backend capability owned by GAMGAM Search, not a third-party metasearch wrapper.

## Implemented

- A deliberately empty source registry. No publisher/domain is implicitly approved for crawling.
- Strict HTTPS URL syntax checks, rejection of IP literals/local hostnames/non-default ports/embedded credentials, and deterministic URL canonicalization.
- Exact-host source allowlisting; a source must have documented permission approval, an allowed robots state, an enabled status, and a bounded crawl interval.
- Arabic-aware query normalization and tokenization while retaining original display text in records.
- A bounded, publisher-attributed index-record contract that rejects pages marked noindex.
- A Node.js safe-fetch adapter that resolves every hostname, rejects mixed or non-public DNS answer sets, pins the validated IP into the HTTPS connection, re-resolves and revalidates every redirect, and enforces response size, timeout, HTML content type, and a required per-host budget callback.
- Detection of page-level \`noindex\` and \`nofollow\` directives from meta robots and \`X-Robots-Tag\`.

## Security boundary — still not a live crawler

The safe-fetch adapter is a low-level Node.js transport module. It is not connected to a scheduler, queue, index store, or public search API. The source registry remains empty, so no site can be fetched through the approved-source path.

**Robots.txt is not yet fetched or parsed automatically.** The registry's \`robotsStatus\` is only a reviewed source-level gate, not proof that every URL path is currently crawlable. Before any production crawl, GAMGAM must add a robots.txt retrieval/cache/parser with fail-closed handling for unavailable or server-error responses, apply Allow/Disallow rules to each path, and enforce crawl-delay where present. Page-level noindex/nofollow is surfaced by the adapter and must be honored by the indexing pipeline.

The adapter must run only in a Node.js runtime where the HTTPS request can use a custom pinned DNS lookup. Do not port this code to a runtime whose network API cannot guarantee destination pinning. It must not be replaced with an ordinary unpinned \`fetch(url)\`.

The initial registry stays empty until each publisher's permission, terms, robots directives, and crawl budget have been reviewed. No unrestricted crawling is enabled.

## Scaling direction

The contracts are provider-neutral and keep source policy, URL policy, language normalization, and index records separate. Future crawler workers must be stateless and schedulable; index storage must be partitionable; query serving must scale independently. Storage adapters must be selected after measured benchmarks. This change provisions no Cloudflare resources, paid plans, API subscriptions, or recurring costs.

## Verify

Run from repository root:

    node --test apps/gamgam-search/tests/*.test.js
