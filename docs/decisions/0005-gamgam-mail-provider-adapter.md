# GAMGAM Mail — provider adapter contract

**Status:** Fake adapter implemented for tests only; no provider is selected or connected.
**Scope:** Server-side boundary for GAMGAM Mail. This document does not authorize DNS edits, provider signup, mailbox provisioning, credentials, sending, or billing.

## Goals

- Keep the GAMGAM Mail product independent of any single mail vendor.
- Keep provider master credentials on the server only.
- Keep GAMGAM Account as the identity authority without storing message bodies in its D1 database.
- Make provider behavior testable with a deterministic fake adapter before connecting a real provider.
- Fail closed: an unconfigured provider must never be presented as an active mailbox.

## Boundary

The future mail application calls a provider adapter through a narrow server-side module. The browser never calls a provider API directly and never receives provider master credentials.

The adapter is responsible only for provider operations. GAMGAM remains responsible for user-facing consent, identity-to-mailbox association, authorization, audit policy, user interface, and provider migration/export experience.

The current implementation at `apps/gamgam-mail/server/fake-mail-adapter.mjs` is **test-only**. It uses in-memory synthetic accounts/messages, performs no network or DNS operations, stores nothing durably, and never sends real email. It must not be presented as a live mailbox provider or wired to production mail routes.

## Initial interface shape

The first implementation exposes these operations on the fake adapter:

- `getCapabilities()` — explicitly reports test-only status and no real delivery.
- `verifyDomain(domain)` — returns an unverified, unchecked, read-only result; it does not query DNS.
- `getMailboxStatus(mailboxId, context)` — reports simulated state after owner authorization.
- `listMessages(mailboxId, query, context)` — returns metadata only, with bounded pagination and search.
- `getMessage(mailboxId, messageId, context)` — retrieves one synthetic message after owner authorization.
- `sendMessage(mailboxId, message, context)` — requires owner authorization and explicit confirmation; it records a local simulated item only and explicitly reports that no delivery occurred.
- `createDraft`, `updateDraft`, `deleteMessage`, `moveMessage`, `reply`, and `forward` — exercise local fake mailbox behavior.
- `exportMailbox(mailboxId, context)` — returns a synthetic-only MBOX-shaped export for tests.

All operations return normalized success/error results. Errors are classified without logging message bodies or credentials. The adapter exposes no provider-specific response objects, credentials, or network capability.

## Security and privacy requirements

1. Provider credentials are server-side secrets only; never commit them or expose them to browser JavaScript.
2. Every mailbox operation must authorize the signed-in GAMGAM user against the server-side mailbox association. The fake adapter uses a trusted server-supplied `actorSubject`; callers must never copy this identity from an untrusted browser field.
3. Do not trust mailbox IDs, user IDs, or provider message IDs supplied by the browser without authorization checks.
4. Do not log message subjects, bodies, attachment contents, passwords, access tokens, or SMTP credentials.
5. Do not copy full message content into GAMGAM Account D1.
6. Do not introduce a new message database until encryption, retention, deletion, backup, recovery, access boundaries, and data residency have been reviewed.
7. Enforce attachment size/type limits and safe download handling at the server boundary. The fake adapter accepts metadata only, not file bytes.
8. Rate-limit send and search operations; prevent sender spoofing and cross-mailbox access.
9. Expose a provider as operational only after provisioning plus successful inbound and outbound acceptance tests.
10. Provider outage or account suspension must not silently erase GAMGAM identity records.

## Implemented fake-adapter test coverage

Tests live in `tests/gamgam-mail/fake-mail-adapter.test.mjs` and run without third-party dependencies:

- adapter declares test-only behavior, no real delivery, and no persistent storage;
- domain verification is read-only and never claims DNS was checked;
- mailbox owner authorization blocks cross-mailbox reads and status access;
- message listing returns metadata only, with bounded pagination and search;
- send requires owner authorization and explicit confirmation;
- fake send records only a local `simulated_not_delivered` item;
- attachment count and aggregate declared-size limits are enforced;
- draft, reply, forward, move, trash, and export behavior is exercised;
- rate-limit and transient provider errors are normalized;
- serialized list results contain neither message bodies nor provider credentials.

These are source-level tests of the fake adapter, not provider interoperability, real delivery, DNS, security penetration, or production acceptance tests.

## Activation gates

A real adapter may be added only after:
- the owner verifies registrar/DNS access and reviews the exact DNS record changes;
- the provider's current free plan, region eligibility, data location, terms, and no-card/no-billing behavior are checked;
- the user explicitly approves the selected provider and any account creation;
- server-side secret storage is available and its permissions are reviewed;
- inbound/outbound delivery, SPF, DKIM, DMARC, spam, attachments, search, threading, export/import, and recovery tests pass.

Until then, GAMGAM Mail must remain clearly marked as a design/test foundation, not a live email service.
