# GAMGAM Mail — Free-tier provider and foundation review

- **Date:** 2026-12-24
- **Status:** Fake adapter test foundation implemented; no provider selected for production.
- **Scope:** GAMGAM-owned email product and its integration boundaries.
- **Out of scope:** NAKLA systems, credentials, data, domains, and infrastructure.

## Product goal

GAMGAM Mail is intended to become a usable email service, not merely an email-verification sender for GAMGAM Account. The product target includes inbox, sent, drafts, spam, trash, search, compose, reply, forward, attachments, and mailbox/account administration. It must support Arabic and RTL, with a clear path to additional languages.

## Non-negotiable constraints

1. Free plan only for the initial evaluation. No purchase, subscription, card, billing profile, paid trial, or service activation that authorizes charges.
2. No Cloudflare R2 or other storage service that requires billing authorization.
3. Do not create or change DNS records until the domain owner and the selected provider are confirmed.
4. Never commit mailbox passwords, provider tokens, SMTP credentials, API keys, or private user mail to the repository.
5. GAMGAM Account remains the identity authority. Mailbox credentials and message storage must not be silently merged into the identity database.
6. Keep the mail provider replaceable behind a documented adapter. GAMGAM owns the product UI, account relationship, policies, and migration path; the external provider is infrastructure only.
7. Do not claim that GAMGAM operates independent mail infrastructure while delivery and mailbox storage are supplied by a third party.

## Domain status gate

The project owner has explicitly confirmed in conversation that they control `gamgam.com`. This is an owner assertion, not independent technical proof of registrar access or DNS-zone control. Current authoritative NS/MX/SPF/DKIM/DMARC state has not yet been inspected.

Before using this domain:
- Verify that the project owner can access the registrar account and authoritative DNS zone, without changing any records.
- Check current registration data through [ICANN Lookup](https://lookup.icann.org/).
- Check current NS, MX, SPF, DKIM, and DMARC records from an authoritative DNS lookup.
- If the domain is not controlled by the project owner, do not configure it or publish addresses on it. A different domain requires explicit owner approval.

## Free-tier provider candidates

The following are vendor-advertised claims, not acceptance-test results. Free plans and terms may change.

### Polpo Mail — candidate for controlled evaluation

Advertised free tier:
- Up to 10 mailboxes per domain, 1 GB per mailbox.
- Webmail, IMAP, SMTP, REST API, 5 aliases, and catch-all.
- Advertised EU hosting in Germany and no credit card.
- Up to 25 MB per message including attachments.
- Mailbox export as MBOX; admin activity log export is also advertised.
- Sending limits are advertised as up to 500 external recipients per mailbox per day (up to 3,000 per domain once established); lower limits apply during the first 60 days.
- Automatic forwarding to external addresses is not included in Free.

Important contractual risks:
- The terms state that free service may be unavailable, interrupted, or discontinued without notice.
- No uptime, backup, or data-recovery commitment is provided.
- Messages may be delayed, undelivered, duplicated, classified as spam, corrupted, or lost.
- Features, limits, and terms may change.

Official references:
- https://polpomail.com/pricing
- https://polpomail.com/terms
- https://polpomail.com/about

Decision: strongest technical fit among the reviewed free candidates for a controlled, non-critical pilot because IMAP, SMTP, REST API, MBOX export, and admin controls are advertised in Free. Still **not approved for production**: service continuity and data recovery are explicitly not guaranteed. Do not place critical or sole-copy mail there.

### Mailbux — alternative candidate

Advertised free tier:
- Up to 7 mailboxes, 7 GB total, one domain.
- Webmail, mobile apps, JMAP, and SMTP.
- IMAP/POP3 and the provider's account-management REST API are paid features; JMAP is advertised on Free for mailbox access.
- Outbound mail includes a “Sent via Mailbux” footer.
- The provider advertises SPF, DKIM, DMARC, and spam/virus filtering.

Official references:
- https://mailbux.com/free-business-email
- https://mailbux.com/terms
- https://mailbux.com/pricing
- https://mailbux.com/smtp-api

Decision: plausible secondary candidate for a webmail/JMAP pilot, but weaker for a clean branded product because of the outbound footer and because IMAP and account-management API are not in Free. JMAP and SMTP claims still require hands-on interoperability and delivery tests.

### Zoho Mail — conditional alternative

Advertised free tier:
- Up to 5 users and 5 GB per user on one custom domain.
- Web-only access; IMAP/POP/ActiveSync are not included.
- Availability is limited to selected data centers (Zoho currently identifies US, EU, and India) and may not be offered in the user's region.

Official references:
- https://www.zoho.com/mail/compare/overview.html
- https://www.zoho.com/mail/help/adminconsole/subscription.html

Decision: do not assume eligibility in Egypt; test signup eligibility before considering it. Not a good fit if standard IMAP integration is required on the free tier.

### DNSExit — small-scale fallback only

Advertised free tier:
- Up to 2 addresses and 100 MB total.
- Webmail, IMAP, POP3, and SMTP.

Official reference:
- https://dnsexit.com/services/free-email-hosting/

Decision: storage is too limited for the intended product except for a disposable proof of concept.

## Current comparison and recommendation

| Requirement | Polpo Free | Mailbux Free | Zoho Free |
|---|---|---|---|
| Mailboxes / storage | 10 × 1 GB | Up to 7 / 7 GB total | Up to 5 × 5 GB |
| Webmail | Yes | Yes | Yes |
| SMTP send | Yes | Yes | Web interface; verify regional plan |
| IMAP | Yes | No | No |
| App/API integration | REST API | JMAP; management REST API paid | Limited; web-only plan |
| Export | MBOX advertised | Migration advertised; export needs verification | Verify before selection |
| Main concern | No uptime/backup/recovery promise | Footer; IMAP and management API paid | Regional availability |

**Provisional recommendation:** keep Polpo as the first candidate for a tightly controlled technical pilot, not as a production commitment. Keep Mailbux as a JMAP-based fallback only if its footer and protocol limits are acceptable. Do not build a provider-specific frontend or hard-code either provider into GAMGAM Account.

This recommendation does not authorize account creation, DNS edits, mailbox provisioning, or credential creation.

## Cloudflare Email Routing

Email Routing is forwarding, not a complete mailbox service. It must not be represented as providing inbox storage or general outbound SMTP. It may be considered only as an optional inbound forwarding feature, not as GAMGAM Mail itself.

## Implemented fake-adapter foundation

A test-only adapter now exists at `apps/gamgam-mail/server/fake-mail-adapter.mjs`, with contract tests in `tests/gamgam-mail/fake-mail-adapter.test.mjs`.

It uses synthetic in-memory mailboxes and messages only. It performs no network requests, DNS lookups, provider calls, durable storage, or real email delivery. Its simulated send operation requires explicit confirmation and returns `simulated_not_delivered`. This is not a production mail service and must not be shown as an active mailbox.

The Foundation workflow runs syntax validation and the fake-adapter test suite. Passing these checks proves only the local contract behavior; it does not prove real provider interoperability or deliverability.

## Required acceptance tests before any production decision

1. Create a provider test workspace only after domain ownership and provider terms are accepted.
2. Verify domain ownership without changing website records.
3. Verify inbound delivery from at least two unrelated mail providers.
4. Verify outbound delivery to at least two unrelated mail providers; inspect SPF, DKIM, and DMARC results.
5. Verify spam handling, message threading, reply, forward, attachments, search, and mobile browser behavior.
6. Verify mailbox export and import into a second provider or standard format.
7. Verify two-factor authentication, administrator role boundaries, mailbox deletion, and recovery procedures.
8. Confirm data location, subprocessors, retention, deletion, incident contact, and applicable data-processing terms.
9. Record actual free-tier limits and ensure there is no card, billing authorization, or automatic paid conversion.
10. Test rate limits, account suspension behavior, password/app-token revocation, and whether mailbox provisioning can be automated without paid-only management APIs.

## Architecture boundary for future implementation

- GAMGAM Account remains the central identity service.
- Mailboxes are provisioned only after explicit user consent and provider/domain eligibility checks.
- A provider adapter owns provider API calls; frontend code never receives provider master credentials.
- Provider credentials are stored only in server-side secrets, never in source files or browser storage.
- Mail content is not copied into GAMGAM Account tables.
- Do not proxy or persist full message bodies in a new GAMGAM database until privacy, encryption, backup, deletion, and recovery designs are approved.
- Mail app UI must not imply that a mailbox exists or is operational until provisioning and a real send/receive test succeed.
- Provide a documented export and provider-replacement path before public launch.

## Current gate

**Fake adapter and source-level contract tests implemented; technical DNS verification, provider due diligence, real provider approval, and production acceptance tests remain pending.** No DNS changes, mailbox creation, API credentials, production mail sending, billing, or public launch are authorized by this review.
