# GAMGAM Main — initial portal release scope

## Purpose

Deliver the first navigable, lightweight entry portal without claiming that search or news providers are already connected. GAMGAM Main is the shared portal, not a seventh application. Search and news discovery remain owned by GAMGAM Search.

## Home experience

The landing page is Arabic-first, RTL, responsive, and search-led. It provides six news discovery slots:

1. Egypt's important headlines and public-service developments.
2. Gold: gram prices by karat, buy/sell distinction, gold pound, timestamp, and making charges only when the source explicitly supplies them.
3. US dollar: distinguish official Central Bank context from each bank's buy/sell rates and timestamp.
4. International headlines.
5. Accidents, road incidents, traffic and emergency notices; protect victims' privacy and do not publish unverified claims.
6. Love and relationships: human-interest stories and responsible relationship content; no rumors, harassment, or fabricated celebrity claims.

Every live item must carry the publisher/source, original URL, publication timestamp, and update timestamp when distinct. Summaries must not be represented as publisher-authored copy. Sponsored content must be labeled.

## Current implementation boundary

The initial shell includes static category slots and local category filtering. Search submission gives an explicit not-connected message. There are no live stories, prices, rates, provider adapters, external API calls, or paid services in this change. Empty states are intentional and safer than invented sample content.

## Provider gate before live data

For each proposed provider, record:
- permission/licensing and permitted commercial use;
- coverage for Egypt and the requested category;
- freshness and timestamp semantics;
- attribution, excerpt, and image-use requirements;
- privacy and data minimization;
- rate limits, reliability, outage behavior, and deduplication;
- total cost and any recurring commitment.

No paid API, subscription, or recurring cost is approved by this implementation. Do not scrape publisher sites or republish full articles by default.

## Acceptance

- Arabic RTL and mobile-first layout.
- Search-first landing page and navigation to six product boundaries.
- Six separate news categories with filter controls.
- No fake article, live price, exchange rate, source, or timestamp.
- Explicit not-connected and empty states.
- Dependency-free automated tests and JavaScript syntax check.
- Separate review on real Android devices and low-bandwidth connections before any public-readiness claim.
