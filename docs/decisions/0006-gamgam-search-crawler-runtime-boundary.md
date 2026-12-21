# ADR 0006: GAMGAM Search crawler runtime and DNS-pinning boundary

- **Status:** Accepted for the current implementation; deployment topology remains undecided.
- **Date:** 2026-12-21
- **Related:** ADR 0005 (GAMGAM-owned web search engine).

## Context

GAMGAM Search's safe-fetch transport is deliberately security-sensitive. It resolves a hostname, rejects every non-public DNS answer, pins the selected validated address into the outbound HTTPS connection, preserves the intended TLS hostname, and repeats the checks for redirects. This is a core SSRF and DNS-rebinding defense, not an optional optimization.

The integrated SQLite harness added in PR #136 proves that the current migrations and D1-shaped adapters compose against Node.js 24 SQLite. It does not prove that the transport or adapters work in Cloudflare Workers or against a deployed Cloudflare D1 database.

## Verified platform constraint

The current transport in `apps/gamgam-search/src/safe-fetch.js` uses:

- `node:dns` `promises.lookup` to resolve all addresses;
- `node:https` `request` with a custom `lookup` callback to pin the validated address;
- TLS `servername` to preserve hostname verification/SNI.

Cloudflare's current Workers documentation states:

1. The Workers implementation of `node:http`/`node:https` is a wrapper around the Fetch API.
2. The `lookup` request option is unsupported by that wrapper.
3. The Workers `node:dns` implementation does not implement `lookup` (it throws `Not implemented`).
4. The Workers `node:https` implementation does not support the `servername` option.

Official platform references (checked 2026-12-21):

- https://developers.cloudflare.com/workers/runtime-apis/nodejs/http/
- https://developers.cloudflare.com/workers/runtime-apis/nodejs/https/
- https://developers.cloudflare.com/workers/runtime-apis/nodejs/dns/

Therefore the current safe-fetch transport cannot be deployed unchanged as a Cloudflare Worker while claiming its required DNS pinning guarantees. A preflight DNS lookup followed by ordinary Worker Fetch is not an acceptable substitute: the request destination is not pinned to the validated address.

## Decision

1. Keep the current crawler transport Node.js-runtime-only until a target runtime is proven to support the exact required DNS resolution, destination pinning, TLS hostname verification, and redirect revalidation behavior.
2. Do not deploy `safe-fetch.js` in Cloudflare Workers, and do not replace its custom lookup with ordinary `fetch`, an ignored `lookup` option, or a DNS preflight check.
3. Treat Cloudflare Workers as a possible future host for the public query/API or control plane only after separate compatibility and security tests. This ADR does not select or authorize that deployment.
4. Keep the crawler, queue, host-budget, telemetry, and index interfaces separable. The data-plane connection between a Node.js crawler and any Cloudflare-hosted queue/database must be designed and tested explicitly; do not assume a D1 binding is directly available to a standalone Node.js process.
5. Do not choose a paid container, VPS, database, tunnel, or recurring service in this ADR. No provider, runtime bill, new secret, D1 database, or live deployment is approved.
6. Before selecting a runtime, build a no-network compatibility test for the exact transport contract, then a controlled staging test against the actual runtime and D1 connection adapter. Verify DNS rebinding/redirect cases and fail closed if pinning cannot be demonstrated.
7. Until those gates pass, keep the source registry empty, crawler control disabled, no scheduled trigger attached, and no live crawling.

## Consequences

- The existing Node.js transport remains the security reference implementation.
- The current SQLite integration tests remain useful but are not D1/Workers deployment evidence.
- Cloudflare Workers may still be useful for other Search components, but not as the crawler transport without a different independently reviewed pinning design.
- Selecting and paying for a production crawler runtime remains a separate decision requiring measured requirements and explicit cost approval.

## Acceptance gates before crawler deployment

- [ ] Target runtime supports a verifiable pinned-destination HTTPS request while preserving hostname TLS verification.
- [ ] DNS answers are validated, all unsafe/mixed answer sets are rejected, and redirects are re-resolved and revalidated.
- [ ] A DNS-rebinding test proves the actual network connection cannot escape the validated address.
- [ ] The durable queue/control/host-budget/telemetry data path is proven against the actual selected database/runtime.
- [ ] No-network and controlled staging tests pass.
- [ ] Cost, availability, operator access, backups, monitoring, and emergency-stop procedures are approved separately.
