# GAMGAM Main — initial portal shell

This is the first static, Arabic RTL portal shell for GAMGAM. It is deliberately dependency-free and designed for mobile-first use and low-bandwidth delivery.

## Included
- Search-first landing experience (the search provider is not connected).
- Six discovery categories: Egypt headlines, gold, USD/EGP, world news, accidents/road updates, and love/relationships.
- Category filtering and clear empty/source-readiness states.
- Entry links for the six independent GAMGAM applications; only the existing Digital Help route is linked as an implemented application.
- No fabricated headlines, quotes, exchange rates, gold prices, timestamps, or live-news claims.

## Not included
- No live search engine, news/RSS/API integration, gold or currency quote feed, backend, analytics, or user tracking.
- The category cards are content slots, not news reports.
- Live sources require terms/licensing, attribution, privacy, reliability, freshness, rate-limit, and cost review before integration. No paid provider is authorized.

## Local preview
Open `index.html` directly in a browser. The page uses local CSS and JavaScript only.

## Verification
Run:
```sh
node --check apps/gamgam-main/app.js
node --test tests/gamgam-main/*.test.js
```
