# GAMGAM Mail

This application directory contains two separate parts:

## Arabic web preview

Open through the GAMGAM Pages preview at `/mail/`.

- Arabic RTL responsive mailbox UI.
- Synthetic `.test` mailboxes and messages only.
- Folder navigation and search operate on in-memory demo data.
- Draft saving and send simulation do not contact SMTP, a provider, or any network endpoint.
- File selection is not uploaded or retained.
- No login is connected. GAMGAM Account currently has no deployed registration/session endpoints.
- Do not collect real passwords, private messages, or attachments in this preview.

## Server-side fake adapter

`server/fake-mail-adapter.mjs` is a test-only provider-neutral contract implementation.

- No provider API, DNS, SMTP, network, or external delivery.
- No durable storage and no GAMGAM Account D1 integration.
- Every mailbox operation is owner-scoped through a trusted server context.
- The simulated send operation requires explicit confirmation and returns `simulated_not_delivered`.
- Attachment checks accept metadata only, not file bytes.

## Production activation gates

Do not present GAMGAM Mail as an active mailbox until:
1. GAMGAM Account registration, authentication, and server-side session validation are deployed and tested.
2. A free provider is approved after checking Egypt eligibility, current terms, data location, and no-card/no-billing requirements.
3. Domain DNS is inspected read-only, and exact MX/SPF/DKIM/DMARC changes are approved before any edit.
4. Real inbound and outbound delivery, attachments, spam, search, export, and recovery tests pass.

No provider, DNS, billing, R2, or production credentials are configured by this application.
