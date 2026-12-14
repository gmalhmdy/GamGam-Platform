# Verification workspace

Planned test areas:
- `integration/`: verify interactions across modules and external dependencies.
- `contract/`: verify stable API and module contracts.
- `resilience/`: verify safe behavior during dependency failures, restarts, overload, rollback, and restore.

Tests must use controlled test data. Destructive resilience tests must never target production without an approved plan and safeguards.
