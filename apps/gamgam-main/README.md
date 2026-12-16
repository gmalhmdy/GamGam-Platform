# GAMGAM Main — news-first portal

Arabic RTL, mobile-first portal. The news feed is the first section shown when the site opens; search and discovery follow it.

## Live news feed
- GitHub Actions fetches publisher RSS feeds every 30 minutes and during manual publishing.
- Sources currently configured: Youm7 general news and accidents feeds, Ahram Online Egypt and World feeds, and Al Jazeera Arabic.
- The build creates `data/news.json`; the page loads it on opening and links directly to each publisher's original article.
- Each card displays the publisher and publication time when supplied by the feed. If a publisher does not provide a date, the page says so rather than inventing one.
- Failed sources are recorded in the generated payload. The page shows a clear empty/error state rather than fabricating stories.
- Only headlines and links are shown; full articles remain on publisher sites.

## Not yet connected
- Live gold quotes, USD/EGP bank rates, a dedicated verified traffic-alert source, and relationship/human-interest editorial feed.
- Search provider.
- No paid service or subscription is used or authorized.

## Verification
```sh
python3 -m py_compile scripts/build_news_feed.py
node --check apps/gamgam-main/app.js
node --test tests/gamgam-main/*.test.js
```
