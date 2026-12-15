# ADR 0001: Six independent GAMGAM applications

- **Status:** Proposed — pending review
- **Date:** 2026-12-15
- **Related architecture:** [GAMGAM Six Applications Architecture](../GAMGAM-SIX-APPLICATIONS-ARCHITECTURE.md)

## Context

GAMGAM's agreed product direction is one ecosystem made of six independent applications, rather than six sections of a single application. Existing repository documents describe overlapping product groupings and must be reconciled without losing existing work or falsely claiming that planned products are implemented.

## Proposed decision

Adopt six top-level applications:

1. GAMGAM Search
2. GAMGAM Help
3. GAMGAM Share
4. GAMGAM Video
5. GAMGAM AI
6. GAMGAM Account

Each application has its own product charter, user journeys, domain rules, data ownership, tests, operational responsibilities, and release readiness. GAMGAM Account is the user-facing account application and owns the identity lifecycle boundary; other applications consume documented identity and authorization contracts and still enforce their own permissions.

Common capabilities may be shared through explicit contracts. The architecture begins modularly; six microservices, databases, repositories, or hosting products are not required unless justified by evidence.

The current `apps/digital-help` directory is preserved as the starting implementation for GAMGAM Help. This proposal does not move or rename it.

## Consequences

### Benefits
- A stable and unambiguous six-product taxonomy.
- Independent product planning and release gates.
- Explicit data ownership and safer cross-application integration.
- Shared identity without merging all product logic into one application.
- A gradual migration path from the current repository.

### Trade-offs
- Six products require sustainable ownership, support, moderation, and maintenance.
- Shared identity is security-critical and requires careful failure handling.
- Product boundaries add design and testing work; avoid unnecessary infrastructure duplication.
- Search, AI, Share, and Video require distinct provider, privacy, safety, legal, and cost reviews.

## Non-decisions

This ADR does not select programming languages, frameworks, databases, hosting, identity vendors, search providers, AI models, video infrastructure, monetization, budgets, or launch dates. It does not authorize paid services or immediate implementation of all six applications.

## Review checklist

- [ ] Confirm six application names and boundaries.
- [ ] Confirm GAMGAM Account's identity responsibility and the other apps' authorization duties.
- [ ] Approve shared-platform capabilities and data ownership rules.
- [ ] Map existing repository assets without destructive moves.
- [ ] Reconcile older product documents.
- [ ] Approve the first implementation slice separately.
