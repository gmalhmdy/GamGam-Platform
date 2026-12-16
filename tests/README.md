# Verification workspace

Dependency-free Digital Help checks live in `tests/digital-help/`.

Run from the repository root with Node.js 22 or later:

```bash
node --test tests/digital-help/*.test.js
node --check apps/digital-help/wifi-guide.js
node --check apps/digital-help/app.js
```

These are source-level checks. They do not replace browser/device testing, content approval, accessibility review, or end-to-end testing.

Planned future test areas:
- `integration/`: verify interactions across modules and external dependencies.
- `contract/`: verify stable API and module contracts.
- `resilience/`: verify safe behavior during dependency failures, restarts, overload, rollback, and restore.

Tests must use controlled test data. Destructive resilience tests must never target production without an approved plan and safeguards.
