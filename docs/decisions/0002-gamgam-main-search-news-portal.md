# ADR 0002: GAMGAM Main portal, Search home, and integrated news

- **Status:** Proposed for project-owner review.
- **Date:** 2026-12-16
- **Supersedes:** No part of ADR 0001; this decision clarifies the presentation and capability placement within the existing six-product model.
- **Related decisions:** [ADR 0001 — Six independent GAMGAM applications](0001-six-independent-applications.md)

## Context

> **Search ownership clarification (ADR 0005):** GAMGAM web search is an independently owned crawler, index, query API, and ranking system. This ADR governs the Main portal and news presentation; it does not authorize a third-party web-search provider. Publisher RSS/news feeds are a separate news-ingestion capability.

The six-product taxonomy establishes GAMGAM Search, Help, Share, Video, AI, and Account as distinct product boundaries. It does not yet state clearly what a person sees first when opening the GAMGAM brand, or where local and international news belongs.

The product owner has directed that the main GAMGAM experience carry the search engine and local and global news. This must be represented without creating a seventh application or weakening the independent ownership of the six products.

## Decision

1. **GAMGAM Main is the ecosystem's entry portal and shared presentation shell, not a seventh application.** It provides the GAMGAM identity, top-level navigation, responsive layout, and entry points to the six products.
2. **The default home experience is Search-led.** The main page opens with the GAMGAM search field as its primary interaction.
3. **News is an integrated discovery capability owned by GAMGAM Search.** The main page may display a local Egypt news feed and an international news feed alongside the search experience. News is not a separate top-level product.
4. **The six product boundaries remain unchanged:** Search, Help, Share, Video, AI, and Account. Search owns web/resource discovery and news discovery; Help remains a separate product with its own user journeys and release gate.
5. **News trust requirements are mandatory:** show publisher/source identity, original headline, publication time and date, and a link to the original publisher. Clearly distinguish publication time from update time; label sponsored content; do not present summaries or AI-generated text as publisher-authored reporting.
6. **Editorial and legal constraints precede live aggregation.** Use licensed feeds, publisher APIs, or other explicitly permitted sources. Do not scrape or republish full articles by default. Respect attribution, copyright, provider terms, rate limits, and geographic restrictions.
7. **Local relevance is configurable and privacy-preserving.** Egypt is the initial market. A user may select a governorate/city or use a general Egypt feed; precise location is not required. Do not infer or expose a person's location in the public feed.
8. **Provider independence and cost control apply.** News/search providers must be replaceable behind documented adapters. Record coverage, freshness, outages, attribution, limits, and recurring costs. No paid API, subscription, or recurring commitment is authorized by this ADR.
9. **No live news or search capability is claimed until a permitted provider is selected, integrated, tested, and deployed.** Static examples or design mockups must be labelled as such.

## Initial experience

The intended GAMGAM Main landing experience is:

- GAMGAM identity and navigation to the six applications.
- A prominent search box as the first and primary action.
- A local news section (Egypt first, with optional governorate/city filtering).
- An international news section.
- Clear source, timestamp, category, and original-article link for every news item.
- Responsive Arabic RTL presentation, with localization-ready structure and graceful behavior on slow connections.

This is a product and architecture target, not a claim that the interface or integrations currently exist.

## Ownership and boundaries

| Capability | Owner | Notes |
|---|---|---|
| Main portal shell and cross-app navigation | GAMGAM platform experience | Shared entry point; not a seventh app |
| Web/resource search | GAMGAM Search | GAMGAM-owned crawler, index, query API, and ranking per ADR 0005; not a third-party search-results provider |
| Local and international news discovery | GAMGAM Search | Feed aggregation and discovery; not a newsroom or original publisher by default |
| Digital guidance | GAMGAM Help | Separate product boundary and acceptance criteria |
| Identity and account controls | GAMGAM Account | Registration remains optional for public search/news unless a justified feature requires it |

## Consequences

- Users receive one clear GAMGAM starting point centered on search and news.
- The six-app count remains stable and product ownership is explicit.
- Search/news needs its own source, licensing, freshness, moderation, privacy, and cost review.
- Search and news must not delay or silently redefine the existing Help pilot acceptance gate.
- The portal shell can be implemented incrementally without requiring six microservices or six databases.

## Non-decisions

This ADR does not choose a news aggregator, RSS/API vendor, framework, database, hosting provider, analytics service, monetization model, or launch date. The separate web-search ownership and architecture decision is recorded in ADR 0005. This ADR does not authorize paid services, article republishing, or a newsroom.

## Acceptance checks before live implementation

- [ ] Search and news source/provider options are compared for licensing, attribution, coverage in Egypt, freshness, reliability, privacy, rate limits, and total cost.
- [ ] A provider-independent adapter contract and failure/fallback behavior are documented.
- [ ] News items preserve source identity, original URL, publication timestamp, and permitted metadata.
- [ ] Copyright, excerpt length, image rights, and publisher terms are reviewed.
- [ ] Arabic RTL, mobile, accessibility, low-bandwidth, empty, loading, stale, and error states are specified.
- [ ] No precise location or account is required for the basic feed.
- [ ] Automated tests cover source attribution, URL safety, timestamps, deduplication, stale items, and provider failure.
- [ ] A real-device review and deployment verification are completed before any live-readiness claim.

## Review checklist

- [x] Keep the approved six-app taxonomy unchanged.
- [x] Assign news discovery to GAMGAM Search.
- [x] Define GAMGAM Main as an entry portal, not an extra app.
- [ ] Review and accept this ADR.
- [ ] Select a permitted no-cost/low-cost initial provider only after comparison and explicit approval of any recurring cost.
- [ ] Implement the portal and live search/news in separately testable increments.
