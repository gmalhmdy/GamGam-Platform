# GAMGAM — جمجم

**An Egyptian-born global digital services ecosystem by JAMALCO.**

**من مصر إلى العالم.**

GAMGAM is an independent digital-platform initiative under JAMALCO. It is designed to begin in Egypt while keeping its product boundaries, architecture, and operating standards ready for international growth. GAMGAM is independent from NAKLA.

## Vision

Build a trusted ecosystem of useful digital services with a consistent experience, strong security, privacy-conscious design, and room to scale across markets and languages.

## GAMGAM Main — the entry portal

GAMGAM Main is the ecosystem's shared entry portal, **not a standalone application**. The home experience opens on the news feed and provides navigation into the independent GAMGAM applications below; it does not merge their product boundaries. News discovery belongs to GAMGAM Search.

The initial Search release displays publisher-attributed news items with publisher-provided summaries and images when available, and links to the original publisher. It is not yet a full independent web search engine. GAMGAM has accepted an owned-engine architecture (ADR 0005) and started its software foundation; the crawler, searchable index, and query API are not implemented or live yet. GAMGAM will not forward web-search queries to an external search engine. Feed classification, timestamp availability, summary relevance, and story-specific image matching remain quality improvements.

News must retain publisher identity, publication time when supplied, and a link to the original source. Never invent missing publication times, summaries, prices, or images. Live aggregation requires permitted/licensed sources, attribution, copyright and privacy review, provider-failure handling, and an explicit cost review. No paid news provider is approved by this statement. See [ADR 0002](docs/decisions/0002-gamgam-main-search-news-portal.md) for the portal/news experience and [ADR 0005](docs/decisions/0005-gamgam-owned-search-engine.md) for the GAMGAM-owned web-search engine.

## The seven independent applications

The top-level GAMGAM product model currently defines seven independent applications:

1. **GAMGAM Search** — discovery of websites, information, services, and useful resources.
2. **GAMGAM Help** — practical digital guidance, troubleshooting, and learning.
3. **GAMGAM Share** — GAMGAM-owned social publishing, discovery, and community interaction.
4. **GAMGAM Video** — GAMGAM-owned video publishing, discovery, and viewing.
5. **GAMGAM AI** — AI-assisted experiences and task-focused tools under GAMGAM's product identity.
6. **GAMGAM Account** — user identity, profile, security, preferences, and connected-app controls.
7. **GAMGAM Play** — a visual, curated app directory for GAMGAM-owned products and selected external apps from verified official publishers. Its scope is defined in [the GAMGAM Play product charter](docs/GAMGAM-PLAY-PRODUCT-CHARTER.md).

These are independent product boundaries, not sections of one application. Each needs its own charter, user journeys, domain rules, data ownership, tests, release criteria, and operational responsibility. They share carefully defined platform capabilities and contracts. Independence does not require seven databases, repositories, or microservices on day one.

## Where other planned services belong

Older planning material mentions GAMGAM ID, Mail, Cloud, Maps, Store, Browser, Security, apps directories, projects, and work opportunities. These names do **not** add applications to the seven-app model and are not approved as separate top-level products.

Their possible placement is:

- **GAMGAM ID** becomes the identity and account capability owned by **GAMGAM Account**; other applications consume its documented identity and authorization contracts.
- **Mail and notifications** may be evaluated as communication capabilities shared across applications, with a separate product proposal required if they become a user-facing standalone service.
- **Cloud and media storage** are infrastructure/platform capabilities, not automatically a consumer cloud application.
- **Maps and location** may be capabilities within Search or another validated user journey; their ownership requires an explicit product decision.
- **Store and apps directory** may be discovery features within Search or Help, subject to official-source and safety review.
- **GAMGAM Play** is the seventh independent GAMGAM application. Its catalog displays GAMGAM products and selected external applications in an icon-first grid, linking only to verified official publisher pages or official platform stores. It is not an open developer marketplace, APK host, or replacement for Google Play / Apple App Store.
- **Browser** may be a Search-adjacent capability or a separate future proposal; it is not a current top-level application.
- **Security** is a cross-platform engineering and user-protection responsibility, with account controls in Account; it is not a separate top-level application.
- **Projects, jobs, and opportunities** remain discovery candidates. Their placement and ownership are undecided and require product discovery, publisher verification, privacy, moderation, and fraud controls.

This mapping preserves useful ideas without silently changing the approved application count. Any proposal to add or split a top-level application must be recorded as an explicit architecture decision.

## Principles

- **Independent foundation:** GAMGAM is separate from NAKLA and its infrastructure, accounts, and credentials.
- **Global-ready, Egypt-first:** start with real needs in Egypt and design for future international expansion.
- **Trust and security:** protect accounts and data; apply secure development practices from the beginning.
- **Useful before broad:** release focused services only when implemented and tested.
- **Transparent progress:** distinguish planned capabilities, prototypes, reviewed content, and verified live features.
- **Mobile and access first:** prioritize Arabic, right-to-left layouts, accessible interfaces, and low-bandwidth use.

## Development approach

1. Maintain the seven-app product boundaries and map existing repository assets without destructive moves.
2. GAMGAM Search v1 is deployed; maintain its known limitations and improve it through separately reviewed iterations.
3. Continue with the GAMGAM Help pilot: audit its draft guides, verify official sources, and complete content, safety, accessibility, and device acceptance checks.
4. Expand each remaining application independently after their own discovery, risk, cost, and readiness gates.

No service should be described as production-ready until it has been implemented, tested, and its deployment verified. A successful GitHub workflow alone does not prove live service readiness.

## Project status

**Stage:** Search initial release deployed; Help audit and pilot preparation next; GAMGAM Account central-identity foundation approved, implementation pending.

GAMGAM Main is published with an initial Search news experience. The live web-search provider and some news categories are not connected, and news quality improvements remain. GAMGAM Help has an existing static interface and draft guide content; it is not yet approved, device-tested, or production-ready. GAMGAM Account now has an approved central-identity product foundation; its authentication service is not implemented or deployed yet. GAMGAM Share, Video, AI, and Play remain independent workstreams at their respective stages.

## Ownership

A JAMALCO initiative.

---
**GAMGAM — From Egypt to the world.**
