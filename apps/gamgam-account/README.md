# GAMGAM Account

**Status:** Server-side login/session routes are implemented behind a fail-closed feature gate; public authentication is not enabled.

GAMGAM Account is the central identity application for the GAMGAM ecosystem. A person creates one account and uses it across GAMGAM applications that support sign-in.

## Initial user experience

- One email address and password for the GAMGAM ecosystem.
- Email verification before the account is treated as verified.
- Sign in and sign out.
- Password reset through a verified email address.
- A profile and security page for account details, active sessions, and connected applications.
- Arabic RTL first, responsive on mobile and desktop, with a path to additional languages.

## Responsibilities

GAMGAM Account owns:
- Registration and authentication.
- Password hashing and credential lifecycle.
- Email verification and password recovery.
- Session issuance, rotation, revocation, and logout.
- Basic profile and account security controls.
- The identity contract consumed by other GAMGAM applications.

Each relying application remains responsible for its own data, permissions, and resource-level authorization. A central account does not mean all applications share all user data.

## Privacy commitments

- Authentication records are not a conversation archive.
- Administrators do not receive routine access to private application content.
- No application may trust a user ID supplied by the browser without a validated identity assertion.
- Authentication secrets and email tokens must never appear in logs.
- Account deletion and data-retention behavior must be documented before launch.

## Account action integration boundary

The server-side orchestration contract now connects action-token consumption to account state changes:

- Email verification calls one transaction-shaped repository operation that must consume the matching `email_verification` token and activate only a pending account together.
- Password recovery calls one transaction-shaped repository operation that must consume the matching `password_reset` token and replace the credential together.
- Disabled accounts, wrong account/purpose, expired or replayed tokens must return no transition and must not consume a valid token.
- Password reset accepts a hash credential from a separately reviewed password-hashing adapter; plaintext passwords are rejected.

The orchestration service has a Cloudflare D1 repository adapter and dedicated SQL migrations. The adapter covers account records, password-hash records, sessions, action tokens, authorization codes, and atomic email-verification/password-reset transitions. The dedicated `gamgam-account-db` schema has been applied remotely and verified by the deployment workflow. The Worker is deployed at `https://gamgam-account-api.gmalhmedy201077.workers.dev`; its health and readiness checks passed while authentication remained disabled. Server-side login/session/logout routes are implemented behind fail-closed gates, but browser sign-in is not yet verified and public authentication is not enabled. The email sender and registration/password-reset HTTP flows remain unconfigured. The password adapter uses versioned PBKDF2-HMAC-SHA-256 (600,000 iterations, 16-byte random salt, 32-byte derived key). This is a PBKDF2 baseline, not Argon2id; algorithm suitability and Worker-runtime performance still require security review before authentication can be enabled.

## Not active yet

There is no public registration endpoint, email-verification sender, or public password-reset flow. The dedicated D1 database and schema are deployed and verified. Login/session/logout routes exist in the Worker but remain disabled until all security and first-party-origin gates are explicitly configured and browser-tested. This README is not evidence of a publicly usable account service.

## Implementation prerequisites

Before production implementation:
1. Create a dedicated GAMGAM D1 database only after confirming the Cloudflare account remains on the free plan; do not enable billing or reuse any Nakla database.
2. Select an email delivery provider and confirm its free limits and sender-domain requirements.
3. Review password hashing, browser sign-in flow, token/session transport, CSRF, replay, rate limits, and account enumeration defenses.
4. Define schema migrations and automated security tests.
5. Integrate GAMGAM AI only after the identity service passes its security and isolation tests.

See [ADR 0003 — Central GAMGAM identity](../../docs/decisions/0003-central-gamgam-identity.md).

## D1 storage implementation

- Migration: `migrations/0001_identity.sql`.
- Adapter: `server/d1-account-repositories.mjs`.
- Password hashing: `server/password-hasher.mjs` (Web Crypto PBKDF2-HMAC-SHA-256, versioned format; wired into Worker login, with runtime performance review still pending).
- Runtime binding name reserved by the adapter: `GAMGAM_ACCOUNT_DB`.
- The schema stores only password hashes and SHA-256 base64url token/session/code digests; it does not store plaintext passwords or raw bearer secrets.
- Email verification and password reset use D1 `batch()` so token consumption and account/credential updates are committed together.
- The dedicated `gamgam-account-db` database is now resolved by exact name, migrated, and schema-verified by the GitHub Actions deployment workflow. No billing or paid plan was enabled by that workflow.
- Local adapter tests run with the repository's Node 22 test workflow; they do not contact Cloudflare.


## Worker authentication integration (gated)

The Worker now wires the existing D1 repositories, PBKDF2 verifier, dummy credential, and account authentication service into these server routes:

- `POST /api/auth/login`: validates a bounded JSON body, applies separate distributed IP and hashed-account rate limits, and issues an opaque HttpOnly session cookie plus a separate CSRF cookie and CSRF token for the trusted web origin.
- `GET /api/auth/session`: validates the opaque session against the D1 digest and current account status, and returns the CSRF token to the trusted web origin so a refreshed page can safely log out.
- `POST /api/auth/logout`: requires the CSRF cookie/header pair and revokes the D1 session.
- Browser requests are restricted to the configured exact web origin; credentialed CORS is explicit and response caching is disabled.

The routes remain fail-closed. They are unavailable unless `GAMGAM_AUTH_ENABLED=true`, `GAMGAM_AUTH_SCHEMA_READY=true`, `GAMGAM_AUTH_FIRST_PARTY_ORIGIN_READY=true`, the dedicated `GAMGAM_ACCOUNT_DB` binding exists, and `GAMGAM_AUTH_RATE_LIMITER` is bound. No such activation setting or rate-limiter binding is added by this change. The current GitHub Pages origin and `workers.dev` API are cross-site; browser third-party-cookie restrictions mean this is not yet a verified production browser sign-in deployment. A Chromium integration test now exercises the login/session/logout lifecycle on separate same-site local origins using a fake authentication service; a first-party production origin and live D1/browser verification are still required before enabling the flag.

Registration, email verification delivery, and password-reset HTTP flows are intentionally not exposed. Existing account login accepts only active accounts with verified email. No Cloudflare settings, DNS, billing, or public-auth activation are changed by this code change.
