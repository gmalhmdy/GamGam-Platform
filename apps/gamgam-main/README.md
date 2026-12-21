# GAMGAM Main — news-first portal

Arabic RTL, mobile-first portal. The news feed is the first section shown when the site opens; search and discovery follow it.

## Publisher-attributed news cards
- GitHub Actions fetches publisher RSS feeds every 30 minutes and during manual publishing.
- Sources currently configured: Youm7 general news and accidents feeds, Ahram Online Egypt and World feeds, and Al Jazeera Arabic.
- The build creates `data/news.json`; the page loads it on opening.
- Cards show the publisher name, publication date when supplied, and a short description/excerpt supplied by the publisher feed when available.
- A news image is displayed only when an image URL is explicitly supplied in that publisher's RSS/Atom item (media content, thumbnail, image enclosure, or embedded feed image). GAMGAM does not substitute stock, generated, or unrelated images.
- Image attribution is displayed using the publisher label. If the feed does not supply an image or description, that element is omitted rather than invented.
- Full articles remain on publisher sites. Summaries are feed-provided excerpts, not copied full articles.
- Failed sources are recorded in the generated payload. If all publisher feeds fail, the build refuses to replace the deployed feed with an empty file.

## Not yet connected
- Live gold quotes, USD/EGP bank rates, a dedicated verified traffic-alert source, and relationship/human-interest editorial feed.
- GAMGAM-owned web-search crawler, index, and query API (foundation started; no live web search yet).
- No paid service or subscription is used or authorized.

## Verification
```sh
python3 -m py_compile scripts/build_news_feed.py
node --check apps/gamgam-main/app.js
node --test tests/gamgam-main/*.test.js
```
