# GAMGAM Mail test adapter

This folder contains a **test-only** provider-neutral mail adapter using synthetic
mailboxes and messages in process memory.

- No provider API, DNS, SMTP, network, or external delivery.
- No durable storage and no GAMGAM Account D1 integration.
- Every mailbox operation is owner-scoped through a trusted server context.
- The send operation requires explicit confirmation and records only a local
  `simulated_not_delivered` item.
- Message listing returns metadata; full bodies are available only through the
  owner-authorized message read operation.
- Attachment checks operate on metadata and declared sizes only; file bytes are
  not accepted or stored.
- The fake adapter must never be presented as a live mailbox or wired into a
  production mail route.

Run the tests from the repository root:

```bash
node --test tests/gamgam-mail/*.test.mjs
```
