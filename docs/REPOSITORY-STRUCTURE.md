# GAMGAM Repository Structure

**Status:** Proposed structure. Directories become active as implementation needs are approved; no framework or cloud provider is assumed.

## Proposed layout

```text
.
├── .github/
│   ├── ISSUE_TEMPLATE/       # Structured bug and change reports
│   └── workflows/            # CI checks and controlled deployment workflows
├── apps/                     # Deployable applications, separated by product
├── packages/                 # Reusable, independently tested shared modules
├── docs/
│   ├── decisions/             # Architecture Decision Records (ADRs)
│   └── runbooks/              # Operational, repair, and recovery procedures
├── infra/
│   ├── environments/          # Development, staging, production definitions
│   └── modules/               # Reusable infrastructure definitions
├── ops/
│   ├── monitoring/            # Health, metrics, alert definitions
│   ├── backup/                # Backup and restore procedures
│   └── incident-response/     # Incident handling procedures
├── security/                  # Security policies and review records
└── tests/
    ├── integration/           # Cross-module behavior
    ├── contract/              # API and module contracts
    └── resilience/            # Recovery and failure-mode tests
```

## Structure rules

- Keep each deployable application inside `apps/`; do not mix unrelated products in one application directory.
- Put shared code in `packages/` only when there is a real reuse case and clear ownership.
- Keep provider-specific infrastructure isolated under `infra/`; do not leak provider configuration into product logic.
- Keep operational instructions in `docs/runbooks/` and operational definitions in `ops/`.
- Keep automated tests close to the behavior they verify where the chosen framework supports it; use top-level `tests/` for cross-cutting tests.
- Keep architecture decisions in `docs/decisions/`, including context, options, decision, consequences, and review date.
- Never store credentials, real user data, database dumps, or private keys in the repository.
- Avoid creating a separate service or package solely for theoretical future scale.

## Environment boundaries

- Development: safe test data and developer-only credentials.
- Staging: production-like configuration with synthetic or approved test data.
- Production: least-privilege credentials, monitored changes, backups, and controlled releases.

Each environment must have separate secrets and data. Production credentials must never be reused in development or staging.

## Hosting and repair readiness

Every deployable application must eventually provide:
- A documented build and start command.
- A health/readiness check.
- Configuration supplied through environment variables or a managed secret store.
- Structured logs that exclude secrets and unnecessary personal data.
- A rollback/release identification method.
- A runbook for common failures.
- Backup/restore guidance for any data it owns.

## What remains undecided

The repository layout does not select a language, framework, database, cloud provider, container platform, or deployment product. Those choices follow the first service's requirements and a cost, security, portability, and operations review.
