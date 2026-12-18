#!/usr/bin/env python3
"""Build an attributed news index from publisher-provided RSS feeds."""
import argparse
import datetime
import email.utils
import json
import re
import sys
import http.cookiejar
from html.parser import HTMLParser
import time
import urllib.request
import xml.etree.ElementTree as ET
from html import unescape
from pathlib import Path
from urllib.parse import urlparse, urljoin, urlencode

try:
    from curl_cffi import requests as browser_requests
except ImportError:  # Local syntax/tests can run without the optional browser transport.
    browser_requests = None

FEEDS = [
    ("egypt", "اليوم السابع", "https://www.youm7.com/rss"),
    ("accidents", "اليوم السابع - حوادث", "https://www.youm7.com/rss/SectionRss?SectionID=203"),
    ("egypt", "Ahram Online - Egypt", "https://english.ahram.org.eg/Portal/1/RSS.aspx"),
    ("egypt", "Google News - أخبار مصر", "https://news.google.com/rss/search?q=%D8%A3%D8%AE%D8%A8%D8%A7%D8%B1+%D9%85%D8%B5%D8%B1+OR+%D8%A3%D8%AD%D8%AF%D8%A7%D8%AB+%D9%85%D8%B5%D8%B1&hl=ar&gl=EG&ceid=EG:ar"),
    ("accidents", "Google News - حوادث وطرق مصر", "https://news.google.com/rss/search?q=%D8%AD%D9%88%D8%A7%D8%AF%D8%AB+%D9%85%D8%B5%D8%B1+OR+%D8%AD%D9%88%D8%A7%D8%AF%D8%AB+%D8%B7%D8%B1%D9%82&hl=ar&gl=EG&ceid=EG:ar"),
    ("world", "Google News - أخبار العالم", "https://news.google.com/rss/search?q=%D8%A3%D8%AE%D8%A8%D8%A7%D8%B1+%D8%A7%D9%84%D8%B9%D8%A7%D9%84%D9%85&hl=ar&gl=EG&ceid=EG:ar"),
    ("world", "الجزيرة العربية", "https://www.aljazeera.net/aljazeerarss/a7c186be-1baa-4bd4-9d80-a84db769f779/73d0e1b4-532f-45ef-b135-bfdff8b8cab9"),
    ("gold", "Google News - أسعار الذهب في مصر", "https://news.google.com/rss/search?q=%D8%B3%D8%B9%D8%B1+%D8%A7%D9%84%D8%B0%D9%87%D8%A8+%D9%81%D9%8A+%D9%85%D8%B5%D8%B1&hl=ar&gl=EG&ceid=EG:ar"),
    ("dollar", "Google News - سعر الدولار في مصر", "https://news.google.com/rss/search?q=%D8%B3%D8%B9%D8%B1+%D8%A7%D9%84%D8%AF%D9%88%D9%84%D8%A7%D8%B1+%D9%81%D9%8A+%D9%85%D8%B5%D8%B1&hl=ar&gl=EG&ceid=EG:ar"),
    ("love", "Google News - العلاقات الزوجية", "https://news.google.com/rss/search?q=%D8%B9%D9%84%D8%A7%D9%82%D8%A7%D8%AA+%D8%B2%D9%88%D8%AC%D9%8A%D8%A9&hl=ar&gl=EG&ceid=EG:ar"),
    ("love", "Google News - الحب والزواج", "https://news.google.com/rss/search?q=%D8%A7%D9%84%D8%AD%D8%A8+%D9%88%D8%A7%D9%84%D8%B2%D9%88%D8%A7%D8%AC&hl=ar&gl=EG&ceid=EG:ar"),
    ("love", "Google News - العلاقات الأسرية", "https://news.google.com/rss/search?q=%D8%A7%D9%84%D8%B9%D9%84%D8%A7%D9%82%D8%A7%D8%AA+%D8%A7%D9%84%D8%A3%D8%B3%D8%B1%D9%8A%D8%A9&hl=ar&gl=EG&ceid=EG:ar"),
    ("love", "Google News - الارتباط والتعارف", "https://news.google.com/rss/search?q=%D8%A7%D9%84%D8%A7%D8%B1%D8%AA%D8%A8%D8%A7%D8%B7+%D9%88%D8%A7%D9%84%D8%AA%D8%B9%D8%A7%D8%B1%D9%81&hl=ar&gl=EG&ceid=EG:ar"),

    ("arab-currencies", "Google News - أخبار الريال السعودي", "https://news.google.com/rss/search?q=%D8%A3%D8%AE%D8%A8%D8%A7%D8%B1+%D8%A7%D9%84%D8%B1%D9%8A%D8%A7%D9%84+%D8%A7%D9%84%D8%B3%D8%B9%D9%88%D8%AF%D9%8A&hl=ar&gl=EG&ceid=EG:ar"),
    ("arab-currencies", "Google News - أخبار الدرهم الإماراتي", "https://news.google.com/rss/search?q=%D8%A3%D8%AE%D8%A8%D8%A7%D8%B1+%D8%A7%D9%84%D8%AF%D8%B1%D9%87%D9%85+%D8%A7%D9%84%D8%A5%D9%85%D8%A7%D8%B1%D8%A7%D8%AA%D9%8A&hl=ar&gl=EG&ceid=EG:ar"),
    ("arab-currencies", "Google News - أخبار الدينار والعملات العربية", "https://news.google.com/rss/search?q=%D8%A3%D8%AE%D8%A8%D8%A7%D8%B1+%D8%A7%D9%84%D8%AF%D9%8A%D9%86%D8%A7%D8%B1+%D8%A7%D9%84%D9%83%D9%88%D9%8A%D8%AA%D9%8A+OR+%D8%A7%D9%84%D8%A8%D8%AD%D8%B1%D9%8A%D9%86%D9%8A+OR+%D8%A7%D9%84%D8%A3%D8%B1%D8%AF%D9%86%D9%8A+OR+%D8%A7%D9%84%D8%B9%D9%85%D9%84%D8%A7%D8%AA+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9&hl=ar&gl=EG&ceid=EG:ar"),
    ("arab-currencies", "Google News - قرارات البنوك المركزية العربية", "https://news.google.com/rss/search?q=%D8%A7%D9%84%D8%A8%D9%86%D9%88%D9%83+%D8%A7%D9%84%D9%85%D8%B1%D9%83%D8%B2%D9%8A%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D8%B9%D9%85%D9%84%D8%A7%D8%AA&hl=ar&gl=EG&ceid=EG:ar"),
    ("sports", "اليوم السابع - الرياضة", "https://www.youm7.com/rss/SectionRss?SectionID=298"),
    ("sports", "Google News - أخبار الرياضة", "https://news.google.com/rss/search?q=%D8%A3%D8%AE%D8%A8%D8%A7%D8%B1+%D8%A7%D9%84%D8%B1%D9%8A%D8%A7%D8%B6%D8%A9+%D9%85%D8%B5%D8%B1+OR+%D8%A7%D9%84%D8%B1%D9%8A%D8%A7%D8%B6%D8%A9+%D8%A7%D9%84%D8%B9%D8%A7%D9%84%D9%85%D9%8A%D8%A9&hl=ar&gl=EG&ceid=EG:ar"),
]
MAX_ITEMS = 100
CATEGORY_LIMITS = {
    "egypt": 15,
    "gold": 15,
    "dollar": 15,
    "arab-currencies": 15,
    "world": 15,
    "sports": 10,
    "accidents": 10,
    "love": 5,
}
TIMEOUT = 15
ATOM = "{http://www.w3.org/2005/Atom}"
MEDIA = "{http://search.yahoo.com/mrss/}"
CONTENT = "{http://purl.org/rss/1.0/modules/content/}"

def clean(value):
    value = unescape(re.sub(r"<[^>]+>", " ", value or ""))
    return re.sub(r"\s+", " ", value).strip()

def first_text(element, names):
    for name in names:
        node = element.find(name)
        if node is not None and node.text:
            return clean(node.text)
    return ""

def parse_date(value):
    if not value:
        return None
    try:
        return email.utils.parsedate_to_datetime(value).isoformat()
    except (TypeError, ValueError, OverflowError):
        try:
            return datetime.datetime.fromisoformat(value.replace("Z", "+00:00")).isoformat()
        except (TypeError, ValueError):
            return None

def valid_http_url(value):
    parsed = urlparse(value or "")
    return parsed.scheme in ("https", "http") and bool(parsed.netloc)

class PublisherImageParser(HTMLParser):
    """Read only image metadata explicitly published on the article page."""
    def __init__(self):
        super().__init__()
        self.images = []
        self.json_ld = False
        self.json_ld_parts = []

    def handle_starttag(self, tag, attrs):
        values = {key.lower(): value for key, value in attrs if value}
        if tag.lower() == "meta":
            key = (values.get("property") or values.get("name") or values.get("itemprop") or "").lower()
            if key in ("og:image", "og:image:url", "twitter:image", "twitter:image:src", "image"):
                candidate = values.get("content", "")
                if valid_http_url(candidate):
                    self.images.append(candidate)
        elif tag.lower() == "link":
            rel = values.get("rel", "").lower().split()
            candidate = values.get("href", "")
            if "image_src" in rel and valid_http_url(candidate):
                self.images.append(candidate)
        elif tag.lower() == "script" and values.get("type", "").lower() == "application/ld+json":
            self.json_ld = True
            self.json_ld_parts = []

    def handle_data(self, data):
        if self.json_ld:
            self.json_ld_parts.append(data)

    def handle_endtag(self, tag):
        if tag.lower() != "script" or not self.json_ld:
            return
        self.json_ld = False
        try:
            data = json.loads("".join(self.json_ld_parts))
        except (TypeError, ValueError):
            return

        def collect(value):
            if isinstance(value, dict):
                for key, child in value.items():
                    if key.lower() in ("image", "thumbnailurl"):
                        candidates = child if isinstance(child, list) else [child]
                        for candidate in candidates:
                            if isinstance(candidate, str) and valid_http_url(candidate):
                                self.images.append(candidate)
                            elif isinstance(candidate, dict):
                                url = candidate.get("url") or candidate.get("contentUrl")
                                if valid_http_url(url):
                                    self.images.append(url)
                    else:
                        collect(child)
            elif isinstance(value, list):
                for child in value:
                    collect(child)

        collect(data)


def image_from_entry(entry):
    # Prefer image URLs explicitly supplied by the publisher's RSS/Atom entry.
    candidates = []
    for tag in (f"{MEDIA}content", f"{MEDIA}thumbnail", "enclosure"):
        for node in entry.findall(tag):
            url = node.attrib.get("url", "")
            media_type = node.attrib.get("type", "")
            if tag == "enclosure" and media_type and not media_type.startswith("image/"):
                continue
            if valid_http_url(url):
                candidates.append(url)
    for tag in (CONTENT + "encoded", "description", "summary", ATOM + "summary", ATOM + "content"):
        node = entry.find(tag)
        if node is None:
            continue
        # tostring preserves nested HTML; unescape handles HTML encoded inside RSS text.
        markup = unescape(ET.tostring(node, encoding="unicode", method="xml"))
        match = re.search(r"""<(?:img|source)\b[^>]*?\b(?:src|data-src)\s*=\s*["']([^"']+)["']""", markup, re.I)
        if match and valid_http_url(match.group(1)):
            candidates.append(match.group(1))
    return candidates[0] if candidates else None


MAX_DIRECT_ARTICLE_IMAGE_LOOKUPS = 8
MAX_GOOGLE_NEWS_RESOLVES = 32
GOOGLE_NEWS_CACHE = {}


def is_google_news_url(url):
    host = (urlparse(url or "").hostname or "").lower()
    return host == "news.google.com" or host.endswith(".news.google.com")


def resolve_google_news_url(url):
    """Resolve a Google News RSS wrapper using a browser-like signed RPC session."""
    if not is_google_news_url(url):
        return url
    if url in GOOGLE_NEWS_CACHE:
        return GOOGLE_NEWS_CACHE[url]
    parsed = urlparse(url)
    parts = [part for part in parsed.path.split("/") if part]
    if len(parts) < 2 or parts[-1] == "articles":
        return None
    article_id = parts[-1]
    user_agent = (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
        "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
    )
    headers = {
        "User-Agent": user_agent,
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
        "Accept-Language": "ar-EG,ar;q=0.9,en-US;q=0.8,en;q=0.7",
        "Referer": "https://news.google.com/",
        "Upgrade-Insecure-Requests": "1",
        "Sec-Fetch-Dest": "document",
        "Sec-Fetch-Mode": "navigate",
        "Sec-Fetch-Site": "none",
    }
    def attribute(page, name):
        match = re.search(r'\\b' + re.escape(name) + r'''=["']([^"']+)["']''', page)
        return unescape(match.group(1)) if match else None
    try:
        if browser_requests is not None:
            session = browser_requests.Session(impersonate="chrome")
            session.cookies.set("CONSENT", "PENDING+987", domain=".google.com", path="/")
            page = ""
            last_status = None
            # Google alternates between these two article paths; try both.
            for article_path in ("rss/articles", "articles"):
                response = session.get(
                    f"https://news.google.com/{article_path}/{article_id}",
                    headers=headers, timeout=8, allow_redirects=True,
                )
                last_status = response.status_code
                page = response.text if response.status_code == 200 else ""
                if page and attribute(page, "data-n-a-ts") and attribute(page, "data-n-a-sg"):
                    break
            if not page or not attribute(page, "data-n-a-ts") or not attribute(page, "data-n-a-sg"):
                print(f"Google News resolver: signature unavailable (HTTP {last_status}).", file=sys.stderr)
                return None
            timestamp = attribute(page, "data-n-a-ts")
            signature = attribute(page, "data-n-a-sg")
        else:
            cookie_jar = http.cookiejar.CookieJar()
            opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(cookie_jar))
            fallback_headers = {**headers, "Cookie": "CONSENT=PENDING+987"}
            page = ""
            for article_path in ("rss/articles", "articles"):
                request = urllib.request.Request(
                    f"https://news.google.com/{article_path}/{article_id}",
                    headers=fallback_headers,
                )
                with opener.open(request, timeout=8) as response:
                    page = response.read(1_500_000).decode("utf-8", errors="replace")
                if attribute(page, "data-n-a-ts") and attribute(page, "data-n-a-sg"):
                    break
            timestamp = attribute(page, "data-n-a-ts")
            signature = attribute(page, "data-n-a-sg")
            if not timestamp or not signature:
                print("Google News resolver: signature unavailable (consent wall or block).", file=sys.stderr)
                return None

        request_data = [
            "garturlreq",
            [["X", "X", ["X", "X"], None, None, 1, 1, "US:en", None, 1,
              None, None, None, None, None, 0, 1],
             "X", "X", 1, [1, 1, 1], 1, 1, None, 0, 0, None, 0],
            article_id, int(timestamp), signature,
        ]
        inner = json.dumps(request_data, ensure_ascii=False, separators=(",", ":"))
        payload = json.dumps([[["Fbv4je", inner]]], separators=(",", ":"))
        rpc_headers = {
            "User-Agent": user_agent,
            "Accept": "*/*",
            "Accept-Language": "ar-EG,ar;q=0.9,en-US;q=0.8,en;q=0.7",
            "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
            "Origin": "https://news.google.com",
            "Referer": "https://news.google.com/",
            "X-Same-Domain": "1",
        }
        rpc_url = "https://news.google.com/_/DotsSplashUi/data/batchexecute?rpcids=Fbv4je"
        if browser_requests is not None:
            rpc_response = session.post(
                rpc_url, data={"f.req": payload}, headers=rpc_headers, timeout=8,
            )
            raw = rpc_response.text
            if rpc_response.status_code != 200:
                raise RuntimeError(f"batchexecute HTTP {rpc_response.status_code}")
        else:
            body = urlencode({"f.req": payload}).encode("utf-8")
            rpc_request = urllib.request.Request(rpc_url, data=body, headers=rpc_headers)
            with opener.open(rpc_request, timeout=8) as response:
                raw = response.read(500_000).decode("utf-8", errors="replace")
        raw = raw.split("\\n\\n", 1)[-1].strip()
        outer = json.loads(raw)
        frame = next((row for row in outer if isinstance(row, list)
                      and len(row) > 2 and row[0] == "wrb.fr" and row[1] == "Fbv4je"), None)
        if not frame or not frame[2]:
            print("Google News resolver: RPC returned no publisher URL.", file=sys.stderr)
            return None
        decoded = json.loads(frame[2])
        publisher_url = decoded[1] if isinstance(decoded, list) and len(decoded) > 1 else None
        if not valid_http_url(publisher_url) or is_google_news_url(publisher_url):
            print("Google News resolver: RPC returned an invalid publisher URL.", file=sys.stderr)
            return None
        GOOGLE_NEWS_CACHE[url] = publisher_url
        return publisher_url
    except Exception as exc:
        print(f"Google News resolver failed: {type(exc).__name__}: {exc}", file=sys.stderr)
        return None

def image_from_article(url):
    """Resolve a missing image from the publisher article's own metadata."""
    if not valid_http_url(url):
        return None
    request = urllib.request.Request(url, headers={
        "User-Agent": "Mozilla/5.0 (compatible; GAMGAM-News/1.0; +https://gmalhmdy.github.io/GamGam-Platform/)",
        "Accept": "text/html,application/xhtml+xml",
    })
    try:
        with urllib.request.urlopen(request, timeout=8) as response:
            final_url = response.geturl()
            if not valid_http_url(final_url) or is_google_news_url(final_url):
                return None
            page = response.read(1_500_000).decode("utf-8", errors="replace")
        parser = PublisherImageParser()
        parser.feed(page)
        for candidate in parser.images:
            absolute = urljoin(final_url, candidate)
            if valid_http_url(absolute):
                return absolute
        return None
    except Exception:
        return None


def attach_publisher_images(items):
    """Prioritize Google News resolution without letting direct feeds consume its budget."""
    direct_items = [item for item in items
                    if not item.get("image_url") and not is_google_news_url(item.get("url", ""))]
    google_items = [item for item in items
                    if not item.get("image_url") and is_google_news_url(item.get("url", ""))]

    # Direct publisher links are useful, but must not starve the much larger Google News
    # section. Keep their budget separate from Google News resolution.
    for item in direct_items[:MAX_DIRECT_ARTICLE_IMAGE_LOOKUPS]:
        image_url = image_from_article(item.get("url", ""))
        if image_url:
            item["image_url"] = image_url
            item["image_source"] = item.get("source")

    resolved_count = 0
    for item in google_items:
        if resolved_count >= MAX_GOOGLE_NEWS_RESOLVES:
            break
        article_url = item.get("url", "")
        publisher_url = resolve_google_news_url(article_url)
        if not publisher_url:
            continue
        resolved_count += 1
        item["google_news_url"] = article_url
        item["url"] = publisher_url
        item["url_source"] = "publisher"
        image_url = image_from_article(publisher_url)
        if image_url:
            item["image_url"] = image_url
            item["image_source"] = item.get("source")
    return items

def read_feed(category, source, url):
    request = urllib.request.Request(url, headers={
        "User-Agent": "GAMGAM-News/1.0 (+https://gmalhmdy.github.io/GamGam-Platform/)",
        "Accept": "application/rss+xml, application/atom+xml, application/xml, text/xml",
    })
    with urllib.request.urlopen(request, timeout=TIMEOUT) as response:
        root = ET.fromstring(response.read())
    entries = root.findall(".//item")
    atom = False
    if not entries:
        entries = root.findall(".//" + ATOM + "entry")
        atom = True
    output = []
    for entry in entries[:25]:
        title = first_text(entry, ["title", ATOM + "title"])
        link = first_text(entry, ["link"])
        if atom:
            link_node = entry.find(ATOM + "link")
            link = link_node.attrib.get("href", "") if link_node is not None else link
        if not title or not valid_http_url(link):
            continue
        date = first_text(entry, ["pubDate", "published", "updated",
            ATOM + "published", ATOM + "updated"])
        description = first_text(entry, ["description", "summary", CONTENT + "encoded",
            ATOM + "summary", ATOM + "content"])
        item = {
            "category": category,
            "title": title[:240],
            "url": link,
            "source": source,
            "published_at": parse_date(date),
            "summary": description[:650] if description else None,
            "image_url": (entry_image := image_from_entry(entry)),
            "image_source": source if entry_image else None,
        }
        output.append(item)
    return output

def select_items(items):
    """Reserve space for every section before filling remaining slots by recency."""
    selected = []
    selected_urls = set()
    counts = {}
    for item in items:
        category = item.get("category", "egypt")
        limit = CATEGORY_LIMITS.get(category, 5)
        if counts.get(category, 0) >= limit:
            continue
        selected.append(item)
        selected_urls.add(item["url"])
        counts[category] = counts.get(category, 0) + 1
    if len(selected) < MAX_ITEMS:
        for item in items:
            if item["url"] in selected_urls:
                continue
            selected.append(item)
            selected_urls.add(item["url"])
            if len(selected) >= MAX_ITEMS:
                break
    selected.sort(key=lambda item: item["published_at"] or "", reverse=True)
    return selected[:MAX_ITEMS]


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", required=True)
    args = parser.parse_args()
    collected, failures, seen = [], [], set()
    for category, source, url in FEEDS:
        try:
            for item in read_feed(category, source, url):
                if item["url"] not in seen:
                    seen.add(item["url"])
                    collected.append(item)
        except Exception as exc:
            failures.append({"source": source, "reason": type(exc).__name__})
    if len(failures) == len(FEEDS):
        raise SystemExit("All publisher feeds failed; refusing to publish an empty replacement feed.")
    collected.sort(key=lambda item: item["published_at"] or "", reverse=True)
    payload = {
        "generated_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "items": attach_publisher_images(select_items(collected)),
        "source_failures": failures,
    }
    output = Path(args.output)
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Generated {len(payload['items'])} news items; {len(failures)} source(s) unavailable.")

if __name__ == "__main__":
    main()
