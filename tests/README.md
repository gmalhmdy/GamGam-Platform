# Verification workspace

Dependency-free checks cover Digital Help and the GAMGAM Mail fake adapter.

Run from the repository root with Node.js 22 or later:

```bash
node --test tests/digital-help/*.test.js
node --check apps/digital-help/wifi-guide.js
node --check apps/digital-help/app.js
node --check apps/digital-help/security/security.js
node --test tests/gamgam-mail/*.test.mjs
node --check apps/gamgam-mail/server/fake-mail-adapter.mjs
```

The GAMGAM Mail suite uses synthetic in-memory mailboxes only. It does not contact a provider, query DNS, send email, or persist messages.

These are source-level checks. They do not replace browser/device testing, content approval, accessibility review, provider interoperability, deliverability, or end-to-end testing.

Planned future test areas:
- `integration/`: verify interactions across modules and external dependencies.
- `contract/`: verify stable API and module contracts.
- `resilience/`: verify safe behavior during dependency failures, restarts, overload, rollback, and restore.

Tests must use controlled test data. Destructive resilience tests must never target production without an approved plan and safeguards.
