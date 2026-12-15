# ADR 0001: Six independent GAMGAM applications

- **Status:** Accepted in principle by the project owner; implementation and technical choices remain separately gated.
- **Date:** 2026-12-15
- **Related architecture:** [GAMGAM Six Applications Architecture](../GAMGAM-SIX-APPLICATIONS-ARCHITECTURE.md)

## Context

GAMGAM is one ecosystem with six distinct product applications, not six sections of one application. Earlier repository documents described overlapping product groupings and candidate services. Those ideas must be reconciled without losing useful work, silently adding more top-level applications, or falsely claiming that planned products are implemented.

## Decision

The top-level GAMGAM product taxonomy is:

1. **GAMGAM Search** — discovery of websites, information, services, and useful resources.
2. **GAMGAM Help** — practical digital guidance, troubleshooting, and learning.
3. **GAMGAM Share** — GAMGAM-owned social publishing, discovery, and community interaction.
4. **GAMGAM Video** — GAMGAM-owned video publishing, discovery, and viewing.
5. **GAMGAM AI** — AI-assisted experiences and task-focused tools under GAMGAM's product identity.
6. **GAMGAM Account** — user identity, profile, security, preferences, and connected-app controls.

Each application has its own product charter, user journeys, domain rules, data ownership, tests, release readiness, and operational responsibilities. They integrate through documented contracts and a common GAMGAM ecosystem.

GAMGAM Account owns the user-facing identity lifecycle and account-control experience. Authentication and authorization are platform capabilities exposed through documented interfaces. Every consuming application remains responsible for enforcing authorization within its own domain.

Common capabilities may be shared through explicit contracts. The architecture begins modularly; six microservices, databases, repositories, or hosting products are not required unless justified by evidence.

The existing `apps/digital-help` directory is preserved as the starting implementation for GAMGAM Help. This decision does not move, rename, or delete it.

## Treatment of previously proposed services

Browser, Mail, Cloud, Maps, Store, Play, Security, apps directories, projects, and work opportunities are not additional top-level applications under this decision. They may be evaluated as product features, shared platform capabilities, or future proposals. Their placement must be documented; any change to the six-app top-level taxonomy requires a new explicit architecture decision.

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

This ADR does not select programming languages, frameworks, databases, hosting, identity vendors, search providers, AI models, video infrastructure, monetization, budgets, or launch dates. It does not authorize paid services or immediate implementation or launch of all six applications. The first implementation slice and each later product release require separate acceptance and readiness decisions.

## Implementation status

The six-app product direction is accepted in principle. This is not proof that six applications exist in working form. GAMGAM Help is the first limited pilot candidate; its current code and draft guides still require content review, acceptance testing, real-device testing, and verified deployment.

## Review and follow-through

- [x] Record the six application names and top-level boundaries.
- [x] Record GAMGAM Account's identity responsibility and consuming applications' authorization duties.
- [x] Define the rule that shared platform capabilities do not become extra top-level applications by implication.
- [x] Preserve existing repository assets without destructive moves.
- [ ] Map all existing repository assets to the six applications and shared platform foundations.
- [ ] Reconcile remaining product and roadmap documents with this decision.
- [ ] Approve the first implementation slice separately after its acceptance criteria are met.
