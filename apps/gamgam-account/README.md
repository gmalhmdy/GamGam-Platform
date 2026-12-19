# GAMGAM Account

**Status:** Product foundation approved; authentication is not implemented or deployed.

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

## Not active yet

There is currently no registration endpoint, login endpoint, user database, email verification sender, password reset flow, or production session service in this application directory. This README records the approved product direction; it is not evidence of a working account service.

## Implementation prerequisites

Before production implementation:
1. Verify a free-tier-compatible database and deployment design; do not enable billing.
2. Select an email delivery provider and confirm its free limits and sender-domain requirements.
3. Review password hashing, browser sign-in flow, token/session transport, CSRF, replay, rate limits, and account enumeration defenses.
4. Define schema migrations and automated security tests.
5. Integrate GAMGAM AI only after the identity service passes its security and isolation tests.

See [ADR 0003 — Central GAMGAM identity](../../docs/decisions/0003-central-gamgam-identity.md).
