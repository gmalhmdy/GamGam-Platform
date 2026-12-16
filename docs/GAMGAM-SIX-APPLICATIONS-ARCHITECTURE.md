# GAMGAM — Historical Architecture Baseline for the Original Six Applications

**Status:** Historical proposal; superseded for product count by the approved GAMGAM Play charter
**Scope:** Product boundaries and platform foundations only. This document records the original six-app baseline and must be read with the later [GAMGAM Play Product Charter](GAMGAM-PLAY-PRODUCT-CHARTER.md), which adds Play as the seventh independent application. This document does not select a framework, database, cloud provider, hosting vendor, or paid service.
**Strategic direction:** Seven independent applications, one coherent GAMGAM ecosystem — Egypt first, global-ready. The six original application descriptions below remain valid; the seventh is GAMGAM Play.

## 1. The product decision

GAMGAM's original product baseline described **six distinct applications**; GAMGAM Play was subsequently approved as the seventh independent application:

1. **GAMGAM Search** — discover websites, information, services, and useful resources.
2. **GAMGAM Help** — practical digital guidance, troubleshooting, and learning.
3. **GAMGAM Share** — publish, discover, and share social content.
4. **GAMGAM Video** — publish, host or deliver, discover, and watch video.
5. **GAMGAM AI** — AI-powered assistance and tools.
6. **GAMGAM Account** — the user's identity, profile, security, preferences, and connected-app controls.

These are product boundaries, not six menu items inside one large application. Each application must have its own product purpose, user journeys, interface, domain rules, release lifecycle, quality criteria, and operational ownership.

They share a common GAMGAM identity and a deliberately small set of platform capabilities. Shared foundations must enable the applications; they must not erase their independence.

### Product taxonomy rule

The six applications above are the original baseline taxonomy. The current approved taxonomy includes GAMGAM Play as a seventh application; see its product charter. Capabilities mentioned in older planning documents — such as maps, a browser experience, app directories, projects, or opportunities — are **not additional top-level applications under the original six-app decision**. They may later be evaluated as features, modules, or separate proposals, but must not silently expand the top-level count. Their placement requires an explicit product decision.

## 1.1 GAMGAM Main entry portal and news placement

GAMGAM Main is the shared entry portal for the ecosystem, not a standalone application. Its home experience is Search-led, with a prominent search interaction and local/international news discovery. The portal shell owns cross-app navigation and shared presentation only; it must not absorb the domain logic or data ownership of the original six products.

Local and international news discovery belongs to **GAMGAM Search**. Search may present source-attributed news feeds alongside web/resource results. Each item must retain publisher identity, original URL, publication timestamp, and clear sponsored-content labeling where applicable. Use licensed feeds/APIs or other permitted sources; do not scrape or republish full articles by default. Provider selection requires a licensing, attribution, coverage, freshness, privacy, reliability, and cost review. Egypt is the initial market, while local filtering must not require precise location.

This portal/news direction is governed by [ADR 0002](decisions/0002-gamgam-main-search-news-portal.md). It does not change the original six application charters or the separate GAMGAM Help release gate. GAMGAM Play is governed by its own product charter.

## 2. The six application charters

### 2.1 GAMGAM Search

**Purpose:** Help people find relevant, useful, and trustworthy information and online resources.

Potential product capabilities, subject to discovery and feasibility:
- Search query entry, suggestions, and query history controls.
- Results grouped by useful types where reliable sources exist.
- Clear source identity, result context, and opening links.
- Safe-search and content-reporting controls.
- Transparent labels for sponsored or promoted placements.
- Language, region, and accessibility preferences.

**Trust boundary:** Do not claim GAMGAM owns a complete independent web index, crawls the entire web, or verifies every result unless those capabilities actually exist and have been tested. Any external index or search provider must be disclosed, licensed, replaceable, and reviewed for cost, privacy, and terms.

### 2.2 GAMGAM Help

**Purpose:** Help people understand and safely solve common digital, device, app, and internet-use problems.

Potential capabilities:
- Searchable help topics and step-by-step guides.
- Clear prerequisites, expected outcomes, and safe escalation paths.
- Guides reviewed against authoritative sources.
- Feedback and issue reporting that do not request passwords or one-time codes.
- Accessible, mobile-first Arabic content with localization support.

**Trust boundary:** Help content must distinguish user-side troubleshooting from problems that require a device manufacturer, app publisher, or internet provider. Never promise to repair a third party's service or recover an account on the user's behalf.

### 2.3 GAMGAM Share

**Purpose:** Give people a GAMGAM-owned place to publish, discover, and share content and interact with others.

Potential capabilities:
- User posts and supported media types.
- Following people or topics, feeds, reactions, and comments.
- Audience selection and privacy controls.
- Blocking, reporting, moderation, and appeals.
- Spam, impersonation, harassment, and abuse prevention.

**Trust boundary:** Privacy defaults, content rules, moderation operations, child-safety measures, and user controls are launch prerequisites, not post-launch extras. GAMGAM owns the product experience and community rules even if replaceable suppliers provide infrastructure.

### 2.4 GAMGAM Video

**Purpose:** Provide a distinct GAMGAM video product for publishing, discovering, and watching video.

Potential capabilities:
- Video publishing and processing workflow.
- Creator channels and content pages.
- Playback, captions, search, discovery, and viewer controls.
- Copyright reporting and rights-holder workflows.
- Content reporting, moderation, age-appropriate controls, and appeals.

**Trust boundary:** Video storage, processing, and delivery can create substantial recurring costs. Copyright ownership and licensing, content moderation, child safety, privacy, bandwidth economics, and operational support must be assessed before implementation or public launch. No video host, CDN, or storage supplier is selected by this document.

### 2.5 GAMGAM AI

**Purpose:** Offer AI-powered assistance and task-focused tools under GAMGAM's own product identity.

Potential capabilities:
- Conversational assistance and task-specific tools.
- Text understanding, drafting, summarization, and analysis.
- User-visible controls for conversation history and data use.
- Clear indication when output is AI-generated and may be wrong.
- Provider adapters so model vendors can be evaluated and replaced.

**Trust boundary:** Do not promise perfect accuracy or present generated output as verified fact. Sensitive or high-impact uses require additional safeguards. Review model-provider terms, data handling, retention, geographic processing, latency, reliability, and cost before connecting a provider. Never expose secrets in client code or logs.

### 2.6 GAMGAM Account

**Purpose:** Provide a coherent identity and account experience across the six applications.

Potential capabilities:
- Registration, sign-in, sign-out, and account recovery.
- User profile and language/accessibility preferences.
- Session and connected-device management.
- Consent, privacy, and account-data controls.
- Security notifications and account-protection settings.
- Connected-app permissions and account deletion workflows.

**Trust boundary:** Account is the user-facing account application and the owner of identity lifecycle policy. Authentication and authorization are platform capabilities consumed through documented interfaces by the other applications. Do not let each application invent its own unrelated password store or identity model.

## 3. Reference architecture

The original target was six independently releasable product applications; the current target is **seven independently releasable product applications over shared platform foundations**, including GAMGAM Play.

```text
                         GAMGAM ECOSYSTEM
                               |
        +----------------------+----------------------+
        |                      |                      |
   GAMGAM Search          GAMGAM Help            GAMGAM Share
        |                      |                      |
        +----------------------+----------------------+
                               |
        +----------------------+----------------------+
        |                      |                      |
   GAMGAM Video            GAMGAM AI            GAMGAM Account
        |                      |                      |
        +----------------------+----------------------+
                               |
                    STABLE PLATFORM CONTRACTS
                               |
       +-----------+-----------+-----------+-----------+
       |           |           |           |           |
    Identity    Permissions  Notifications  Media    Audit/
    & sessions  & consent     & messaging   services  security
       |           |           |           |           |
       +-----------+-----------+-----------+-----------+
                               |
                    DATA & INFRASTRUCTURE LAYER
        Per-domain ownership | backups | monitoring | secrets
        environments | deployment | recovery | provider adapters
```

This is a logical view, not a mandate to deploy every box as a separate server. The implementation may initially be a modular application or a small number of deployables, provided the six product boundaries and data ownership rules remain enforceable.

### Shared platform capabilities

The following are cross-product capabilities, **not additional top-level applications**:
- Identity, authentication, sessions, and authorization.
- Consent, privacy preferences, and account lifecycle.
- Notifications and user communication preferences.
- Media metadata and safe media-processing interfaces where appropriate.
- Audit/security events and abuse-report routing.
- Localization, accessibility conventions, and design-system foundations.
- Observability, deployment controls, secrets handling, backup, and recovery.

Only create a shared component when at least two real use cases need it and a clear owner can maintain it. Avoid building speculative platform services.

## 4. Independence rules

Each application must have:

1. A written charter, supported user journeys, and explicit out-of-scope list.
2. A clear domain owner and data owner.
3. Its own interface and product-specific configuration.
4. Versioned API or module contracts for cross-application integration.
5. Independent tests and a release/rollback identity.
6. Documented security, privacy, moderation, and support requirements appropriate to its risks.
7. A health/readiness signal and an operational runbook before production.

Independence does **not** require six repositories, six databases, or six microservices on day one. Those are deployment and technology decisions to make only when justified by isolation, scale, compliance, team ownership, or reliability needs.

## 5. Data ownership and integration

- Each application owns its domain data and business rules.
- Other applications must not write directly into another application's tables or private storage.
- Cross-app access must use documented interfaces with authentication, authorization, validation, and rate limits.
- Shared identity identifiers may link records, but must not turn every application's data into one unrestricted shared profile.
- Use asynchronous events only when there is a real need for decoupling, retries, or independent processing. Define event versioning, idempotency, delivery guarantees, and failure handling.
- Avoid duplicating sensitive personal data. Store only what a product needs and define retention and deletion behavior.
- Define export, backup, restore, and migration procedures for important data before production use.

## 6. Identity and access model

- GAMGAM Account is the user-facing home for identity and account controls.
- Applications rely on a central identity capability through standard, documented protocols selected during technical design.
- Use short-lived, protected sessions/tokens and validate issuer, audience, expiry, and required permissions.
- Apply least privilege: an application receives only the claims and permissions it needs.
- Separate authentication (who the user is) from authorization (what the user may do).
- Support guest access where a product can safely provide value without registration, especially public help content.
- Require stronger checks for sensitive account changes and high-risk actions.
- Administrative access must be separately controlled, logged, reviewed, and protected with multi-factor authentication where supported.

No identity vendor or protocol configuration is selected here; the exact implementation is a documented technical decision.

## 7. Security, privacy, and trust baseline

Security and privacy requirements apply to all six applications:
- Threat-model each product and its external integrations before implementation.
- Keep secrets in managed secret storage; never commit them or embed them in browser code.
- Enforce TLS in transit and appropriate encryption at rest.
- Validate input and output, encode untrusted content, and protect against common web and API attacks.
- Apply least privilege to users, staff, services, and deployment credentials.
- Maintain dependency and vulnerability checks, security review, and incident response.
- Minimize personal data; define purpose, access, retention, export, and deletion.
- Avoid collecting precise location, contacts, or sensitive attributes without a justified feature and explicit controls.
- Provide reporting and response workflows for harmful content and abuse in Share and Video.
- Clearly disclose third-party data processing and provider dependencies.
- Keep audit logs useful for security while excluding passwords, tokens, and unnecessary personal information.

Each application requires a risk-specific review; a single generic checklist is not enough for Share, Video, or AI.

## 8. Global readiness: Egypt first, global-ready

- Arabic and right-to-left support are first-class requirements, not later translations.
- Externalize text and support localization of dates, numbers, time zones, and currencies.
- Keep country-specific legal, policy, and operational settings explicit and reviewable.
- Do not assume one country's privacy, consumer, copyright, or child-safety rules apply everywhere.
- Review applicable Egyptian requirements before launch in Egypt and obtain local review before entering another jurisdiction.
- Design for low-bandwidth mobile use, graceful failure, and accessible interfaces.
- Do not announce international availability until language, support, legal, payment (if any), and operational readiness have been verified.

## 9. Reliability and operating discipline

Before a product is called production-ready, it must have:
- Separate development, test/staging, and production configuration and data.
- Repeatable build and deployment steps with protected production credentials.
- Automated tests appropriate to its critical journeys.
- Monitoring for availability, errors, latency, and relevant business failures.
- Backups and a tested restore procedure for persistent data.
- Documented incident ownership, escalation, and rollback.
- Capacity and cost estimates, including traffic spikes and third-party usage.
- A support and content-maintenance process.
- A verified live deployment and a visible record of known limitations.

A green GitHub workflow proves only that the checks in that workflow passed. It does not prove that the live application works, is secure, or is ready for users.

## 10. Delivery sequence

Build the architecture in controlled steps; do not attempt six full launches simultaneously.

### Stage 0 — Architecture and repository foundation
- Approve the six application charters and boundaries.
- Map current repository files and code to the target architecture.
- Identify conflicting or obsolete product descriptions.
- Define security, data, release, and decision-record conventions.
- Select no paid provider without explicit approval.

**Exit:** The repository accurately documents the six-product model, current implementation status, and unresolved decisions.

### Stage 1 — Shared foundation design
- Define identity and authorization contracts.
- Define application-to-application API conventions.
- Define data ownership, environments, secrets, logging, and audit boundaries.
- Define baseline CI, deployment, backup, and recovery patterns.

**Exit:** Architecture decisions are documented and testable; no speculative infrastructure is deployed.

### Stage 2 — First useful application slice
- Choose the first user problem using evidence and cost/risk review.
- Build one narrow end-to-end journey.
- Test on real mobile devices and slow connections.
- Run a limited pilot and measure usefulness and failure points.

**Exit:** The slice passes its acceptance checks and has an owner, support process, and verified deployment.

### Stage 3 — Account integration and additional products
- Introduce shared sign-in when user value and product requirements justify it.
- Add each remaining application as its own bounded product.
- Integrate through stable contracts; do not couple release cycles unnecessarily.
- Approve Share, Video, and AI only after their specific risk, policy, and cost gates are met.

**Exit:** Each application independently meets its readiness criteria and can fail or be updated without uncontrolled failure across the ecosystem.

### Stage 4 — Scale and international expansion
- Measure actual usage and bottlenecks before scaling infrastructure.
- Add redundancy, distributed components, or regional deployment only when justified.
- Review country-specific legal, language, data, and support requirements before each launch.

**Exit:** Expansion is supported by evidence, funding, operational capacity, and jurisdiction-specific approval.

## 11. Decisions deliberately left open

This baseline does not choose:
- Programming language, frontend/backend framework, or repository count.
- Database, hosting, cloud, CDN, video-processing, or search provider.
- Identity vendor or exact authentication protocol configuration.
- AI model provider, model routing, or commercial terms.
- Monetization, subscriptions, advertising, or payment processing.
- Launch dates, traffic promises, or production service-level commitments.

Each choice must be supported by requirements, a cost and risk comparison, portability/exit considerations, and an Architecture Decision Record (ADR). Paid commitments require explicit approval.

## 12. Architecture acceptance checklist

Before this baseline is treated as approved:
- [ ] The six product names and purposes are accepted.
- [ ] Each product boundary and shared-platform boundary is understood.
- [ ] Existing repository contents are mapped without deleting working functionality.
- [ ] Conflicting older documents are reconciled or clearly marked as historical/candidate ideas.
- [ ] No technology or paid provider is implied to have been selected.
- [ ] The first implementation slice and its measurable acceptance criteria are separately approved.

**Current implementation status:** This document is a proposal. It does not mean the six original applications have been implemented, deployed, or tested.


## Historical baseline note — GAMGAM Play

GAMGAM Play was approved after this original six-application baseline was written. It is the seventh independent top-level application, not a feature of Video or Search. Its scope, trust boundaries, catalog model, and release gates are defined in [GAMGAM Play Product Charter](GAMGAM-PLAY-PRODUCT-CHARTER.md). Where this historical document says “six applications” as a count, read it as “the six original applications”; it does not exclude Play from the current ecosystem. Shared platform principles continue to apply to Play without collapsing its product independence.
