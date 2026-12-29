# JAMALCO Governance Charter — Version 1.0

**Status:** Initial governance proposal for review  
**Applies to:** JAMALCO initiatives and the GAMGAM digital ecosystem  
**Date:** 2026-12-29

## 1. Identity and direction

- **JAMALCO** is the parent company vision and operating identity for advanced technology, scientific research, product development, and innovation.
- **GAMGAM** is the primary digital ecosystem and product brand under JAMALCO: **من مصر إلى العالم**.
- GAMGAM remains a collection of clearly bounded products and services. A shared entry point does not erase each product's ownership, data boundaries, security responsibilities, or release criteria.
- NAKLA is a separate project. Its data, infrastructure, credentials, users, business rules, and operational resources must not be mixed with JAMALCO or GAMGAM.

## 2. Zero-spend-before-production rule

**No money is to be spent before a product reaches verified production readiness.**

Before that gate:
- Use only free tiers, free tools, and appropriately licensed open-source software.
- Do not buy or renew domains, hosting, servers, certificates, APIs, datasets, software, subscriptions, or licenses.
- Do not enable paid plans, paid add-ons, usage-based billing, or services that can create charges.
- Do not make a DNS, production, account, or infrastructure change that creates a cost or commits the owner to a paid service.
- If a requirement cannot be met for free, document the blocker and stop that part of the work. Find a free alternative or defer it.
- Never enter payment details, accept a paid trial that converts to billing, or upgrade a plan without the owner's explicit approval.

After verified production readiness, spending is still **not automatic**. Any proposed expense requires a separate cost/benefit explanation and explicit owner approval before action.

## 3. Evidence-based execution

Every work item must identify:
1. The user or business need.
2. The current verified state.
3. The proposed change and its scope.
4. Free tools and dependencies required.
5. Tests and evidence required for acceptance.
6. Risks, privacy implications, and rollback approach where relevant.

A successful commit, pull request, CI workflow, preview, or deployment is not by itself proof that a user-facing service is complete. Production readiness requires the deployed service to be reachable, configured safely, exercised through real user journeys, and supported by observable evidence.

Report status precisely as **planned**, **in progress**, **implemented**, **tested**, **deployed**, or **production-verified**. Do not present planned or partially implemented capabilities as live.

## 4. Sources, research integrity, and factual claims

**No material factual, scientific, medical, legal, financial, technical, or market claim should be presented as verified without traceable evidence appropriate to the claim.**

For research and knowledge features:
- Record the source title, author or responsible organization, publication date when available, access date when relevant, and a direct URL or persistent identifier.
- Prefer primary research, peer-reviewed publications, official institutional sources, standards, original datasets, and official technical documentation.
- Evaluate methodology, recency, conflicts of interest, corrections/retractions, and limitations.
- Cross-check consequential claims against independent sources where feasible.
- Distinguish established findings from hypotheses, estimates, interpretations, opinions, and unresolved questions.
- If evidence is unavailable or insufficient, say so plainly. Never fabricate a citation, author, paper, DOI, quote, dataset, date, result, or URL.
- Preserve attribution and comply with copyright, database rights, licenses, terms of use, and access restrictions. Do not scrape or redistribute content without a lawful and permitted basis.
- Search results and AI-generated summaries are discovery aids, not substitutes for inspecting the underlying source.

## 5. Privacy, security, and user ownership

- Collect only data necessary for a clearly stated feature.
- Do not sell users' personal data, private files, private conversations, or unpublished research.
- Private user content must not be added to public search indexes or research corpora without a valid, explicit basis and appropriate user control.
- Apply least privilege, secure authentication, safe session handling, encryption where supported, input validation, and documented retention/deletion behavior.
- Clearly disclose what is stored, why it is stored, who can access it, and whether it is shared.
- Do not claim confidentiality, backup, recovery, encryption, or deletion guarantees unless implemented and verified.

## 6. Product and research portfolio

JAMALCO's intended areas of work:
- Digital products and services through GAMGAM.
- Artificial intelligence and applied intelligent systems.
- Scientific research, evidence discovery, analysis, and reproducible workflows.
- Research and development laboratories, prototypes, and technical experimentation.
- Business solutions, partnerships, and sustainable revenue.

GAMGAM Research is a proposed integrated research environment, not a claim that a complete research department or licensed scholarly database already exists. Its staged capabilities may include:
- Discovery of open and permitted scholarly sources with source-level attribution.
- Research question development and literature mapping.
- Evidence comparison and critical appraisal.
- Data analysis and reproducible methods.
- Reference management and structured writing.
- Research project workspaces and collaboration.
- Innovation tracking and conversion of validated knowledge into prototypes.

Each capability must have its own discovery, rights review, cost review, implementation, and acceptance tests.

## 7. Sustainable business model

The goal is to build useful products that can support JAMALCO sustainably without compromising trust:
- Keep a meaningful free entry path where operationally feasible.
- Consider paid advanced tools, institutional services, enterprise solutions, training, and clearly disclosed service fees only after validating real user value.
- Never make access to a source appear scientifically more credible merely because it is paid.
- Do not sell or monetize private user data or unpublished research.
- Disclose prices, limits, commissions, and commercial relationships clearly.
- Do not launch a paid offering until its service, support, legal, privacy, and cost obligations are understood.

## 8. Intellectual property and open-source practice

- Track ownership and licenses for code, datasets, models, media, and research materials.
- Keep third-party notices and license obligations.
- Do not claim ownership of external research, models, datasets, or code.
- Record JAMALCO-created inventions, software, documentation, and research outputs with provenance and contributor information.
- Prefer interoperable formats and avoid unnecessary vendor lock-in.

## 9. Delivery gates

Work proceeds in this order:
1. **Inventory:** inspect existing repositories, services, databases, workflows, and known limitations.
2. **Stabilize:** address security, correctness, data integrity, documentation, and tests.
3. **Research foundation:** establish source policy, research workflows, and a small useful pilot.
4. **Product validation:** test with real users and collect consent-based feedback.
5. **Production verification:** validate complete user journeys, operations, privacy, and reliability.
6. **Revenue validation:** test sustainable offerings without compromising the free entry path or trust.
7. **Responsible scale:** expand the team, infrastructure, partnerships, and R&D only when justified and approved.

Do not skip gates to create an appearance of progress.

## 10. Decision and change control

- This charter is the default decision framework for new JAMALCO/GAMGAM work.
- Product-specific charters and architecture decision records may add detail but must not silently weaken these principles.
- Changes involving cost, billing, DNS, production credentials, data migrations, external data sharing, or user privacy require explicit owner approval when they create material risk or commitment.
- Record material architecture and policy changes in version-controlled documentation.
- When a proposal conflicts with this charter, stop and document the conflict before implementation.

---

**Core promise:** JAMALCO and GAMGAM will build from verified knowledge, protect user trust, create original technology, and earn growth through real value—not fabricated claims, hidden costs, or premature promises.
