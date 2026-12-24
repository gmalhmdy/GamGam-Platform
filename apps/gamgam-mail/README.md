# GAMGAM Mail

GAMGAM Mail is being built as a private mailbox application connected to the central GAMGAM identity. The current public page remains a synthetic preview, not a live email service.

## Arabic web preview

Open through the GAMGAM Pages preview at `/mail/`.

- Arabic RTL responsive mailbox UI.
- Synthetic `.test` mailboxes and messages only.
- Folder navigation and search operate on in-memory demo data.
- Draft saving and send simulation do not contact SMTP, a provider, or any network endpoint.
- File selection is not uploaded or retained.
- No live login is connected to this preview. The Account Worker has gated login/session/logout routes and a separate gated Mail API path; public authentication remains disabled.
- Do not collect real passwords, private messages, or attachments in this preview.

## Server-side fake adapter

`server/fake-mail-adapter.mjs` is a test-only provider-neutral contract implementation.

- No provider API, DNS, SMTP, network, or external delivery.
- No durable storage.
- Every mailbox operation is owner-scoped through a trusted server context.
- The simulated send operation requires explicit confirmation and returns `simulated_not_delivered`.
- Attachment checks accept metadata only, not file bytes.

## D1 inbound-storage foundation

The first persistent-storage slice is now implemented in code:

- Migration: `migrations/0001_mail_storage.sql`.
- Repository: `server/d1-mail-repository.mjs`.
- Dedicated binding name reserved: `GAMGAM_MAIL_DB`.
- A mailbox is unique per GAMGAM Account subject and its address is unique case-insensitively.
- Inbound message ingestion accepts only active mailboxes, stores bounded plain-text content, and uses the provider message ID for idempotent retries.
- Listing, message reads, read-state changes, and folder moves are scoped in SQL to the validated owner subject.
- Message list responses omit message bodies; full bodies are returned only by the owner-scoped message lookup.
- The repository does not authenticate browser input. Its `ownerSubject` must come from a validated GAMGAM Account session. Inbound ingestion must be called only after a trusted provider webhook/signature has been verified.

**Not deployed or active:** no D1 Mail database has been created or migrated, no production Mail binding or route is configured, no provider webhook is configured, and no mailbox address is provisioned. A gated same-origin API handler now lives inside the Account Worker: it validates the existing host-only Account session on the server, derives the owner subject from that verified session, and never accepts an owner subject from browser input. The gate requires both `GAMGAM_WEB_ORIGIN=https://gamgam.com` and `GAMGAM_ACCOUNT_ORIGIN=https://account.gamgam.com`, plus explicit Mail enable/schema flags and a dedicated `GAMGAM_MAIL_DB` binding. This same-site subdomain requirement is intentional: it keeps the `__Host-` session cookie on the Account host while allowing the GAMGAM web app to make credentialed same-site requests. The current GitHub Pages preview is not that first-party origin and is not connected to this API. This code does not receive email by itself. It also does not parse MIME, store attachment bytes, or send outbound email. No Cloudflare resources, DNS records, billing, or production credentials are changed by this implementation.

## Cloudflare inbound Email Worker

A separate, code-only inbound Worker now uses Cloudflare Email Routing with a bounded MIME parser:

- Entry point: `inbound-worker/index.mjs`; handler logic: `inbound-worker/handler.mjs`.
- Uses the Cloudflare-prepended first `Authentication-Results` header and requires `authserv-id=mx.cloudflare.net` plus `dmarc=pass`. It does not trust a later forged header.
- Reads at most 1 MiB per message, stores plain text only, and permanently rejects attachments until an explicit attachment policy and storage are built.
- Stores no raw MIME or HTML. It preserves an empty SMTP reverse-path rather than inventing a sender address.
- Uses a recipient-scoped digest of stable Message-ID/envelope fields for retry idempotency. Messages without Message-ID receive unique IDs and are not falsely treated as duplicates.
- D1 errors propagate as transient failures so the sending server can retry; policy/authentication failures are explicit permanent rejections.

**Not active:** the Worker has no production D1 binding, no Email Routing rule, and no MX/DNS changes. It rejects mail unless `GAMGAM_MAIL_INBOUND_ENABLED=true`, `GAMGAM_MAIL_SCHEMA_READY=true`, `GAMGAM_MAIL_DOMAIN`, and the dedicated `GAMGAM_MAIL_DB` binding are explicitly present. The Wrangler file is a template only.

## Remaining activation gates

1. Configure the first-party `gamgam.com` app and `account.gamgam.com` Account Worker route only after explicit approval; keep public auth and Mail gates disabled until then.
2. Approve and provision a dedicated free-plan GAMGAM Mail D1 database, then apply the migration and verify readiness.
3. Provision the dedicated D1 binding and, only after approval, configure Cloudflare Email Routing to invoke the inbound Worker; then run end-to-end delivery tests.
4. Define attachment storage, limits, malware handling, retention, export, and deletion before accepting attachments.
5. Select an outbound provider only after confirming free eligibility in Egypt and no-card/no-billing terms. Until then, outbound delivery remains disabled.
6. Test real inbound delivery, owner isolation, duplicate webhook retries, spam handling, search, export, and recovery before declaring the mailbox live.

GAMGAM Mail must never use Nakla infrastructure, databases, credentials, or data.
