# GAMGAM Account — Security and Integration Gates

This file is the implementation gate for the central GAMGAM identity service. It does not enable authentication and is not a deployment instruction.

## Architecture invariants

- GAMGAM Account remains the only identity authority for the GAMGAM ecosystem.
- The existing dedicated GAMGAM D1 schema is the identity record store; never use a Nakla database.
- Relying applications receive a validated identity assertion from GAMGAM Account. They keep their own application data and resource-level authorization.
- No external identity provider may become a second account system or require users to create duplicate identities.
- No billing, paid plan, or paid service may be enabled without explicit owner approval.
- Private application content, including conversations, is not exposed to account administrators by default.

## Required gates before any public authentication route

### 1. Password credentials
- The Worker uses a Web Crypto PBKDF2-HMAC-SHA-256 adapter (600,000 iterations, random 16-byte salt, 32-byte derived key, versioned encoding); its suitability and cost in the actual Workers runtime remain unapproved.
- Explicitly treat PBKDF2 as the current compatibility baseline, not Argon2id. Review whether a vetted Argon2id implementation can run safely in the target Workers runtime before production approval.
- Verify the implementation against published test vectors and malformed-input cases, and benchmark its cost in the actual Workers runtime.
- Use a per-password random salt and an explicit, versioned algorithm/parameter identifier.
- Enforce password length and request-size limits before expensive work.
- Never log, persist, return, or include plaintext passwords in errors.
- Add tests for wrong passwords, malformed hashes, parameter upgrades, and timing-sensitive comparison behavior.

### 2. Registration and email verification
- Normalize and validate email addresses consistently.
- Create accounts only in the pending-verification state.
- Generate high-entropy, purpose-bound, expiring tokens; store only token digests.
- Consume a verification token and activate its pending account atomically.
- Make replay, expiry, wrong-purpose, wrong-subject, and disabled-account cases fail safely.
- Do not reveal whether an email address already has an account.

### 3. Sessions and browser security
- Use opaque, high-entropy session secrets; store only their digests.
- Set secure, HttpOnly, appropriately scoped SameSite cookies when cookie transport is selected.
- Define session expiry, rotation, logout, revocation, and concurrent-session behavior.
- Protect state-changing requests against CSRF and validate Origin/Host as defense in depth.
- Do not accept a browser-supplied subject/user ID as proof of identity.
- Add tests for expired, revoked, replayed, and cross-account sessions.

### 4. Abuse controls and privacy
- Apply rate limits to registration, login, verification, and password reset.
- Keep response behavior resistant to account enumeration.
- Redact passwords, tokens, cookies, and authorization codes from logs and diagnostics.
- Define retention, deletion, and recovery procedures before launch.
- Keep administrator access to private application content disabled by default.

### 5. Integration and deployment
- Test the D1 adapter and migration against an isolated local database first.
- Confirm the target Cloudflare account remains on the free plan; do not enable billing.
- Bind only a dedicated GAMGAM D1 database after its identity and schema are verified.
- Keep authentication disabled until all preceding gates have passing automated tests and a reviewed deployment configuration.
- Integrate GAMGAM Main and GAMGAM AI only after the central identity contract and cross-application authorization tests pass.

## Current verified boundary

The Worker exposes health/readiness plus gated login/session/logout routes. The dedicated GAMGAM D1 schema is deployed and verified. Authentication remains disabled unless all required feature flags, the dedicated D1 binding, first-party origin readiness, and distributed rate-limit binding are present. Registration, verification-email delivery, and password-reset HTTP routes are not implemented. This is intentional until the security gates above are satisfied.

## Completion evidence required

A gate is not complete because a route exists or a deployment succeeds. Completion requires:
1. Automated tests covering success, failure, replay, expiry, abuse, and isolation cases.
2. A reviewed diff and passing repository checks.
3. A deployment check that confirms the intended dedicated GAMGAM resources without enabling billing.
4. A separate explicit approval before public authentication is enabled.


## Worker route integration status (2026-12-24)

- Implemented, but gated: `POST /api/auth/login`, `GET /api/auth/session`, and `POST /api/auth/logout`.
- Login uses the D1 account/credential/session repositories and the real PBKDF2 verifier with the valid dummy hash for unknown email.
- Login is blocked unless a Cloudflare distributed rate-limit binding is present. Each attempt consumes separate IP-wide and normalized-account buckets; the account identifier is SHA-256 hashed before use as a limiter key. The route also requires an exact allowed Origin and JSON request body.
- Session secrets are sent only in Secure, HttpOnly, host-only cookies; logout uses a separate CSRF cookie/header pair. Login returns the CSRF token only to the exact allowed web origin, and session lookup re-issues it after a page refresh when needed. Session and CSRF cookies use `SameSite=Lax` for the intended same-site first-party deployment. Responses use no-store.
- The effective authentication gate requires all five existing readiness inputs: `GAMGAM_AUTH_ENABLED=true`, `GAMGAM_AUTH_SCHEMA_READY=true`, `GAMGAM_AUTH_FIRST_PARTY_ORIGIN_READY=true`, the dedicated `GAMGAM_ACCOUNT_DB` binding, and `GAMGAM_AUTH_RATE_LIMITER.limit()`. It also requires an explicitly configured, syntactically valid HTTPS `GAMGAM_WEB_ORIGIN` (origin only: no path, credentials, or non-HTTPS scheme); the GitHub Pages fallback is never accepted as proof of first-party readiness. Without these conditions, `/health` reports authentication disabled and auth routes return 503.
- No rate-limit binding or enable flag is configured in this PR. Do not enable public authentication yet.
- GitHub Pages and the current `workers.dev` endpoint are cross-site. Third-party-cookie blocking makes the browser session unverified; establish a first-party same-site origin and test real browser cookie behavior before activation.
- Registration, verification-email sending, password reset HTTP routes, and public signup remain out of scope until a real sender and abuse controls are configured.
- A Chromium browser test now exercises same-site cross-origin login, cookie persistence, session restoration, CSRF-protected logout, and anonymous state after logout using a fake authentication service; it does not exercise live D1 or the production domain.
- This PR does not change Cloudflare, D1 data, DNS, billing, or deploy settings.


## PBKDF2 local Workers-runtime benchmark

A Wrangler/workerd-only benchmark runs in Foundation checks. It reports warm measurements for hashing, verification, round trips, and two concurrent hashes. The local workerd result is diagnostic only: it is not a Cloudflare production CPU measurement and does not establish production CPU limits or suitability. Public authentication remains disabled pending a controlled production-runtime review.
