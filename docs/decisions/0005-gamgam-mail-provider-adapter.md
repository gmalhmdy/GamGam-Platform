# GAMGAM Mail — provider adapter contract

**Status:** Design contract only. No provider is selected or connected.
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

## Initial interface shape

The first implementation should expose these operations behind a server-only module:

- getCapabilities() — report supported protocols and operations; do not infer capabilities from vendor name.
- verifyDomain() — return a structured result for domain verification; read-only until a separately approved DNS change plan exists.
- getMailboxStatus(mailboxId) — report provisioning and service state without exposing secrets.
- listMessages(mailboxId, query) — return metadata and opaque provider message identifiers, with pagination.
- getMessage(mailboxId, messageId) — retrieve one message only after authorization.
- sendMessage(mailboxId, message) — send only after explicit user action and server-side authorization.
- createDraft, updateDraft, deleteMessage, moveMessage, reply, and forward — only when the chosen provider supports them and tests prove behavior.
- exportMailbox(mailboxId) — return a documented portable export, such as MBOX, when supported.

All operations return normalized success/error results. Provider-specific response objects must not leak to browser code. Errors must be classified (authentication, permission, rate limit, transient provider failure, unsupported capability, invalid input) without logging message bodies or credentials.

## Security and privacy requirements

1. Provider credentials are server-side secrets only; never commit them or expose them to browser JavaScript.
2. Every mailbox operation must authorize the signed-in GAMGAM user against the server-side mailbox association.
3. Do not trust mailbox IDs, user IDs, or provider message IDs supplied by the browser without authorization checks.
4. Do not log message subjects, bodies, attachment contents, passwords, access tokens, or SMTP credentials.
5. Do not copy full message content into GAMGAM Account D1.
6. Do not introduce a new message database until encryption, retention, deletion, backup, recovery, access boundaries, and data residency have been reviewed.
7. Enforce attachment size/type limits and safe download handling at the server boundary.
8. Rate-limit send and search operations; prevent sender spoofing and cross-mailbox access.
9. Expose a provider as operational only after provisioning plus successful inbound and outbound acceptance tests.
10. Provider outage or account suspension must not silently erase GAMGAM identity records.

## Test-first sequence

Before real credentials exist, implement only a fake adapter and contract tests for:
- unconfigured provider reports unavailable;
- capabilities are explicit and unsupported operations fail safely;
- mailbox A cannot read or send from mailbox B;
- provider credentials never appear in serialized responses or logs;
- pagination is stable and bounded;
- rate-limit and transient failures are normalized;
- attachment size limits are enforced;
- send requires an explicit authorized request;
- no message body is persisted to the identity database.

The fake adapter must use synthetic accounts and messages only. It must not send email or contact a vendor.

## Activation gates

A real adapter may be added only after:
- the owner verifies registrar/DNS access and reviews the exact DNS record changes;
- the provider's current free plan, region eligibility, data location, terms, and no-card/no-billing behavior are checked;
- the user explicitly approves the selected provider and any account creation;
- server-side secret storage is available and its permissions are reviewed;
- inbound/outbound delivery, SPF, DKIM, DMARC, spam, attachments, search, threading, export/import, and recovery tests pass.

Until then, GAMGAM Mail must remain clearly marked as a design/test foundation, not a live email service.