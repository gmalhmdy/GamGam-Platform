# ADR 0003 — Central GAMGAM identity

- **Status:** Accepted as the product and architecture direction; implementation is staged.
- **Scope:** All GAMGAM applications, beginning with GAMGAM Account and GAMGAM AI.
- **Owner:** GAMGAM / JAMALCO.

## Context

GAMGAM has multiple independent applications. Creating a separate username and password in each application would fragment identity, security controls, account recovery, and user experience.

## Decision

GAMGAM will provide one central account identity. A person registers once and uses the same GAMGAM account across every application that supports sign-in.

The initial registration direction is email address + password + verified email, as agreed by the product owner. The identity service is the sole authority for authentication and account lifecycle. Applications consume documented, short-lived, verifiable identity assertions and enforce their own application permissions.

## Security and privacy requirements

1. Passwords are never stored or logged in plaintext. Password hashing must use a reviewed, modern password-hashing implementation with parameters benchmarked for the selected runtime.
2. Email verification and password recovery use single-use, expiring, purpose-bound tokens. Tokens are stored hashed where applicable and are never logged.
3. Sessions must be revocable, protected against CSRF and replay, and use secure transport. Token lifetimes, rotation, logout, and cross-device behavior must be documented and tested.
4. Every application must authorize each resource on the server. A user ID supplied by a browser is never proof of identity.
5. Authentication data is separated from application content. GAMGAM Account does not grant administrators routine access to private user content.
6. Rate limits, anti-enumeration responses, audit events without secrets, account deletion, and recovery procedures are required before public launch.
7. No passwords, signing keys, provider credentials, email secrets, or production identifiers are committed to the repository.

## Architecture direction

- GAMGAM Account owns registration, sign-in, email verification, password reset, sessions, profile basics, and connected-app consent.
- Other applications do not create local passwords. They validate identity assertions from the central service and keep application-specific authorization local to their own domain.
- The first deployment may use a shared identity API and a relational store, provided the chosen services are verified to fit the approved free-tier and operational constraints.
- The identity contract must remain provider-neutral. Do not couple application code directly to a vendor-specific user table or SDK.
- Browser sign-in flow, cookie/token transport, and custom-domain implications must be threat-modeled against the actual GAMGAM hosting origins before implementation.

## Explicitly not approved yet

- A specific database, identity vendor, email delivery provider, paid plan, or production budget.
- Production account creation or email sending.
- A production session/token format before security review.
- Cloud conversation storage or administrative recovery access to readable conversation content.

No paid service or billing upgrade may be enabled without explicit owner approval.

## Delivery gates

1. Confirm hosting origins, free-tier limits, and the email delivery path.
2. Review the threat model and select password hashing and session design.
3. Implement migrations and the identity API behind tests.
4. Test registration, verification, sign-in, reset, revocation, rate limits, and cross-account isolation.
5. Integrate one application (GAMGAM AI) as the first relying party.
6. Only after successful verification, enable public registration and expand to the remaining applications.

## Consequences

Users get one GAMGAM identity across applications. A central identity service becomes security-critical and must be operated, monitored, and tested accordingly. An outage may affect sign-in across applications, so existing signed-in sessions and safe failure behavior need explicit design.
