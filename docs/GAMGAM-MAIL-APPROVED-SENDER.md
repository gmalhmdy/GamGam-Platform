# GAMGAM Mail — Approved sender identity

- **Decision date:** 2026-12-29
- **Decision:** The project owner approved `no-reply@gamgam.com` as GAMGAM's official automated sender address.
- **Status:** Identity approved; real delivery is not configured or active.

## Approved address

`no-reply@gamgam.com`

Use this address as the From address for future automated GAMGAM messages, limited to:

- Account registration and email-verification messages.
- Password-reset messages.
- Account-security notifications.

The approval is for the sender identity only. It does not establish that the mailbox exists, that the domain's mail records are configured, or that any message can currently be delivered.

## Safety and activation boundaries

- Do not send real email until an outbound provider has been selected, its free-tier eligibility and terms have been checked, and a real delivery test has passed.
- Do not create a paid account, enter payment details, enable billing, or accept a paid trial.
- Do not change DNS, MX, SPF, DKIM, or DMARC records under this decision.
- Do not create or provision the mailbox under this decision.
- Do not enable GAMGAM Account registration, verification, or password-reset routes under this decision. Those routes and their abuse controls remain separate implementation gates.
- Do not claim that email is sent, delivered, or operational while the fake adapter is in use. Its simulated result is not delivery.
- Keep the sender address in server-side configuration when a real provider adapter is implemented; never expose provider credentials or secrets to the browser or commit them to the repository.

## Current implementation status

The existing GAMGAM Mail fake adapter is test-only and does not contact SMTP or an external provider. The Account service's public registration, email-verification delivery, and password-reset HTTP routes remain unimplemented/gated as documented in `apps/gamgam-account/SECURITY-GATES.md`.

Therefore:

- **Sender address decision:** approved.
- **Real mailbox provisioning:** not done.
- **DNS/mail authentication records:** not changed or verified as part of this decision.
- **Outbound provider integration:** not configured.
- **Real send/receive test:** not run.
- **Public account email flows:** not enabled.

Any of the above activation steps requires its own review and explicit approval where it changes external services, DNS, billing, or production state.
