# GAMGAM Mail — Free-tier provider and foundation review

- **Date:** 2026-12-24
- **Status:** Discovery only; no provider selected for production.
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

The proposed identity `@gamgam.com` is not confirmed as owned or controlled by GAMGAM/JAMALCO. Public search surfaced a nameserver listing that includes `gamgam.com`, but this is not a live authoritative WHOIS/RDAP result and does not prove registrant identity or current MX configuration.

Before using this domain:
- Confirm that the project owner controls the registrar account and DNS zone.
- Check current registration data through [ICANN Lookup](https://lookup.icann.org/).
- Check current NS, MX, SPF, DKIM, and DMARC records from an authoritative DNS lookup.
- If the domain is not controlled by the project owner, do not configure it or publish addresses on it. A different domain requires explicit owner approval.

## Free-tier provider candidates

The following are vendor-advertised claims, not acceptance-test results. Free plans and terms may change.

### Polpo Mail — candidate for controlled evaluation

Advertised free tier:
- Up to 10 mailboxes per domain, 1 GB per mailbox.
- Webmail, IMAP, SMTP, REST API, 5 aliases, and catch-all.
- Advertised EU hosting and no credit card.

Important contractual risks:
- The terms state that free service may be interrupted or discontinued without notice.
- No uptime, backup, or data-recovery commitment is provided.
- Message delivery, preservation, and security are not guaranteed.
- The provider can change free-plan limits and terms.

Official references:
- https://polpomail.com/pricing
- https://polpomail.com/terms
- https://polpomail.com/about

Decision: suitable only for a non-critical pilot after domain ownership, privacy/DPA review, export testing, and real send/receive tests. Not approved as production dependency.

### Mailbux — alternative candidate

Advertised free tier:
- Up to 7 mailboxes, 7 GB total, one domain.
- Webmail, JMAP, SMTP, mobile apps, and SPF/DKIM/DMARC.
- IMAP/POP3 and API access are paid features.
- Outbound mail includes a “Sent via Mailbux” footer.

Official references:
- https://mailbux.com/free-business-email
- https://mailbux.com/terms
- https://mailbux.com/pricing

Decision: not preferred for a provider-neutral GAMGAM integration because API and IMAP are not included in the free tier.

### Zoho Mail — conditional alternative

Advertised free tier:
- Up to 5 users and 5 GB per user on one custom domain.
- Web-only access; IMAP/POP/ActiveSync are not included.
- Availability is limited to selected data centers and may not be offered in the user's region.

Official references:
- https://www.zoho.com/mail/compare/overview.html
- https://www.zoho.com/mail/help/adminconsole/subscription.html

Decision: do not assume eligibility in Egypt; test signup eligibility before considering it.

### DNSExit — small-scale fallback only

Advertised free tier:
- Up to 2 addresses and 100 MB total.
- Webmail, IMAP, POP3, and SMTP.

Official reference:
- https://dnsexit.com/services/free-email-hosting/

Decision: storage is too limited for the intended product except for a disposable proof of concept.

## Cloudflare Email Routing

Email Routing is forwarding, not a complete mailbox service. It must not be represented as providing inbox storage or general outbound SMTP. It may be considered only as an optional inbound forwarding feature, not as GAMGAM Mail itself.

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

**Blocked on domain control confirmation and provider due diligence.** No DNS changes, mailbox creation, API credentials, production mail sending, billing, or public launch are authorized by this review.
