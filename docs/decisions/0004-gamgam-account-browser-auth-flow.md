# GAMGAM Account — first implementation boundary

**Status:** Technical design for review; no production authentication is enabled by this document.

## Goal

Establish a secure browser-to-identity flow for the existing GAMGAM hosting origins before adding credential storage or enabling public registration. The current public web origin is `https://gmalhmdy.github.io`; the current AI API is hosted separately at `https://gamgam-ai-api.gmalhmedy201077.workers.dev`. These are different sites. A cookie set by the Worker must not be assumed to work as a first-party session cookie in a GitHub Pages application.

## Selected first-stage flow

Use an OAuth 2.1-style authorization-code flow with PKCE (S256) for GAMGAM applications:

1. A relying application creates a cryptographically random `state`, `code_verifier`, and S256 `code_challenge` using Web Crypto.
2. It redirects the browser to the central Account authorization page on the identity service's own origin. The request includes the exact registered redirect URI, challenge, state, and requested minimal scopes.
3. The Account page performs sign-in on its own first-party origin. Credentials are submitted only to the identity service over HTTPS.
4. After successful authentication and consent, the identity service issues a short-lived, single-use authorization code bound to the client, redirect URI, and PKCE challenge. The browser is redirected to the exact registered URI with the code and original state.
5. The relying application verifies state, then exchanges the code and verifier directly with the identity API. The API consumes the code once and returns a short-lived signed access assertion with issuer, audience, subject, issued-at, expiry, and unique token ID.
6. The relying application's server verifies signature, issuer, audience, expiry, and token ID before deriving the user identity. A browser-supplied user ID is never trusted.
7. Applications keep access assertions in memory and restart authorization when necessary. Do not put bearer tokens, passwords, verification tokens, or refresh tokens in localStorage, sessionStorage, URLs, analytics, or logs.

This flow avoids relying on cross-site cookies being accepted by GitHub Pages. The Account origin may use a Secure, HttpOnly, SameSite=Lax first-party session cookie for its own login page, with CSRF protection on state-changing requests. That cookie is not treated as an application session cookie.

## Required server-side controls

- Authorization codes: cryptographically random, single-use, short expiry (maximum 2 minutes), stored hashed, and bound to client ID, exact redirect URI, and PKCE S256 challenge.
- Access assertions: short expiry (target 5 minutes), explicit issuer and audience, key ID, algorithm allowlist, and key rotation plan. Reject `none`, unknown keys, wrong audience, and clock-skew outside a small documented allowance.
- State: generated and checked by the relying application; reject missing or mismatched values.
- Redirects: exact allowlist matching; no wildcards, open redirects, or user-controlled redirect hosts.
- Authentication: reviewed password hashing implementation supported by the chosen runtime; never invent a custom password hash.
- Abuse protection: per-IP and per-account rate limits, generic login/reset responses, bounded request sizes, and audit events without credentials or tokens.
- Recovery and verification: purpose-bound, single-use, expiring random tokens; store only token hashes; do not claim email verification or password reset works until a real sender is configured and tested.
- Revocation: server-side session and account status checks for sensitive operations; document the maximum revocation delay for short-lived assertions.
- CORS: exact allowlist for known GAMGAM application origins; CORS is not authentication.
- Data isolation: every data query is scoped from the validated server-side subject, never a submitted account ID.

## Storage and deployment boundary

Do not select or create a production database, send email, create bindings, or deploy this service as part of this design step. The storage interface must remain provider-neutral and support atomic one-time code consumption. Before choosing an implementation, verify the currently available free-tier limits and operational behavior of the candidate store. No billing upgrade is permitted.

The identity API must have a separate namespace and credentials from Nakla. No Nakla database, Firebase project, tokens, or secrets may be reused.

## Application integration contract

A relying application may accept an identity only after validating an assertion with all of these checks:

- signature validates against a pinned/allowlisted issuer key;
- `iss` equals the configured GAMGAM Account issuer;
- `aud` equals that application's registered client ID;
- `sub` is present and treated as an opaque stable identifier;
- `exp` and `iat` are valid;
- `jti` is not replayed where the operation requires one-time semantics;
- account/session status is acceptable for the requested operation.

Each application must still authorize access to its own records. A valid GAMGAM identity does not grant access to another user's conversations, files, wallet, or other application data.

## Acceptance tests required before production

1. Successful authorization-code + PKCE exchange.
2. Wrong verifier, wrong state, wrong client, and wrong redirect URI are rejected.
3. An authorization code cannot be redeemed twice or after expiry.
4. Missing, malformed, expired, wrong-issuer, and wrong-audience assertions are rejected.
5. Revoked sessions and disabled accounts cannot perform protected operations.
6. Login and reset responses do not reveal whether an email address exists.
7. Rate limits activate without logging secrets.
8. Two users cannot read or mutate each other's application records by changing IDs in requests.
9. CORS rejects unregistered origins; direct API calls still require authentication.
10. No credential, code, token, or signing key appears in logs, URLs, test snapshots, or repository history.

## Explicit non-goals for this stage

- No live registration, sign-in, sign-out, email verification, or password reset.
- No email provider or sender-domain configuration.
- No database provisioning or schema migration.
- No production signing key or secret.
- No conversation archive, admin-readable chat backup, or cross-app content sharing.
- No custom domain purchase, paid service, or billing change.

## Next implementation sequence

1. Review this origin and authorization flow against the actual application routes.
2. Add provider-neutral schema and repository interfaces with tests for atomic one-time code consumption.
3. Implement the identity API behind a test-only storage adapter.
4. Select a free-tier production store only after checking limits and confirming no billing change.
5. Add real password hashing and rate-limit tests.
6. Add a real email delivery adapter only after a provider and sender path are verified.
7. Integrate GAMGAM AI as the first relying application; do not enable public registration until the security acceptance tests pass.
