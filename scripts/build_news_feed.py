#!/usr/bin/env python3
"""Build an attributed news index from publisher-provided RSS feeds."""
import argparse
import datetime
import email.utils
import json
import re
from html.parser import HTMLParser
import time
import urllib.request

try:
    from curl_cffi import requests as browser_requests
except ImportError:  # Local runs may omit the optional browser-compatible client.
    browser_requests = None
import xml.etree.ElementTree as ET
from html import unescape
from pathlib import Path
from urllib.parse import urlparse, urljoin, parse_qs

FEEDS = [
    ("egypt", "Bing News - أخبار مصر", "https://www.bing.com/news/search?q=%D8%A3%D8%AE%D8%A8%D8%A7%D8%B1+%D9%85%D8%B5%D8%B1&format=rss&setmkt=ar-EG"),
    ("accidents", "Bing News - حوادث مصر", "https://www.bing.com/news/search?q=%D8%AD%D9%88%D8%A7%D8%AF%D8%AB+%D9%85%D8%B5%D8%B1&format=rss&setmkt=ar-EG"),
    ("world", "Bing News - أخبار العالم", "https://www.bing.com/news/search?q=%D8%A3%D8%AE%D8%A8%D8%A7%D8%B1+%D8%A7%D9%84%D8%B9%D8%A7%D9%84%D9%85&format=rss&setmkt=ar-EG"),
    ("gold", "Bing News - سعر الذهب في مصر", "https://www.bing.com/news/search?q=%D8%B3%D8%B9%D8%B1+%D8%A7%D9%84%D8%B0%D9%87%D8%A8+%D9%81%D9%8A+%D9%85%D8%B5%D8%B1&format=rss&setmkt=ar-EG"),
    ("dollar", "Bing News - سعر الدولار في مصر", "https://www.bing.com/news/search?q=%D8%B3%D8%B9%D8%B1+%D8%A7%D9%84%D8%AF%D9%88%D9%84%D8%A7%D8%B1+%D9%81%D9%8A+%D9%85%D8%B5%D8%B1&format=rss&setmkt=ar-EG"),
    ("love", "Bing News - العلاقات الزوجية", "https://www.bing.com/news/search?q=%D8%A7%D9%84%D8%B9%D9%84%D8%A7%D9%82%D8%A7%D8%AA+%D8%A7%D9%84%D8%B2%D9%88%D8%AC%D9%8A%D8%A9&format=rss&setmkt=ar-EG"),
    ("arab-currencies", "Bing News - الريال السعودي مقابل الجنيه", "https://www.bing.com/news/search?q=%D8%A7%D9%84%D8%B1%D9%8A%D8%A7%D9%84+%D8%A7%D9%84%D8%B3%D8%B9%D9%88%D8%AF%D9%8A+%D9%85%D9%82%D8%A7%D8%A8%D9%84+%D8%A7%D9%84%D8%AC%D9%86%D9%8A%D9%87&format=rss&setmkt=ar-EG"),
    ("arab-currencies", "Bing News - الدرهم الإماراتي مقابل الجنيه", "https://www.bing.com/news/search?q=%D8%A7%D9%84%D8%AF%D8%B1%D9%87%D9%85+%D8%A7%D9%84%D8%A5%D9%85%D8%A7%D8%B1%D8%A7%D8%AA%D9%8A+%D9%85%D9%82%D8%A7%D8%A8%D9%84+%D8%A7%D9%84%D8%AC%D9%86%D9%8A%D9%87&format=rss&setmkt=ar-EG"),
    ("arab-currencies", "Bing News - الدينار الكويتي مقابل الجنيه", "https://www.bing.com/news/search?q=%D8%A7%D9%84%D8%AF%D9%8A%D9%86%D8%A7%D8%B1+%D8%A7%D9%84%D9%83%D9%88%D9%8A%D8%AA%D9%8A+%D9%85%D9%82%D8%A7%D8%A8%D9%84+%D8%A7%D9%84%D8%AC%D9%86%D9%8A%D9%87&format=rss&setmkt=ar-EG"),
    ("sports", "Bing News - أخبار الرياضة", "https://www.bing.com/news/search?q=%D8%A3%D8%AE%D8%A8%D8%A7%D8%B1+%D8%A7%D9%84%D8%B1%D9%8A%D8%A7%D8%B6%D8%A9&format=rss&setmkt=ar-EG"),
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
    # Bing uses a namespaced News:Image element in some RSS responses.
    for node in entry.iter():
        local_name = node.tag.rsplit("}", 1)[-1].lower()
        candidate = node.attrib.get("url", "")
        media_type = node.attrib.get("type", "")
        # Bing's News:Image element stores the thumbnail URL as text, not an attribute.
        if local_name in ("thumbnail", "image") and not candidate:
            candidate = clean(node.text or "")
        if local_name in ("thumbnail", "image", "content") and valid_http_url(candidate):
            if local_name != "content" or not media_type or media_type.startswith("image/"):
                parsed_image = urlparse(candidate)
                if parsed_image.scheme == "http" and (parsed_image.hostname or "").lower().endswith("bing.com"):
                    candidate = parsed_image._replace(scheme="https").geturl()
                candidates.append(candidate)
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


MAX_DIRECT_ARTICLE_IMAGE_LOOKUPS = 50


def is_google_news_url(url):
    host = (urlparse(url or "").hostname or "").lower()
    return host == "news.google.com" or host.endswith(".news.google.com")


def resolve_bing_news_url(url):
    """Extract the publisher URL from Bing News' click-through RSS link."""
    parsed = urlparse(url or "")
    host = (parsed.hostname or "").lower()
    if host not in ("bing.com", "www.bing.com", "m.bing.com"):
        return url
    if parsed.path.lower() not in ("/news/apiclick.aspx", "/news/apiclick"):
        return url
    values = parse_qs(parsed.query)
    candidate = (values.get("url") or values.get("u") or [""])[0]
    return candidate if valid_http_url(candidate) else url


def image_from_article(url):
    """Resolve a missing image from the publisher article's own metadata."""
    if not valid_http_url(url):
        return None
    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        "Accept": "text/html,application/xhtml+xml",
        "Accept-Language": "ar-EG,ar;q=0.9,en;q=0.8",
    }
    try:
        if browser_requests is not None:
            response = browser_requests.get(
                url, headers=headers, impersonate="chrome", timeout=6,
                allow_redirects=True,
            )
            response.raise_for_status()
            final_url = str(response.url)
            if not valid_http_url(final_url) or is_google_news_url(final_url):
                return None
            page = response.content[:1_500_000].decode(
                response.encoding or "utf-8", errors="replace"
            )
        else:
            request = urllib.request.Request(url, headers=headers)
            with urllib.request.urlopen(request, timeout=6) as response:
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
    """Fill missing images from direct publisher article pages; never use stock fallbacks."""
    direct_items = [
        item for item in items
        if not item.get("image_url")
        and valid_http_url(item.get("url", ""))
        and not is_google_news_url(item.get("url", ""))
    ]
    for item in direct_items[:MAX_DIRECT_ARTICLE_IMAGE_LOOKUPS]:
        image_url = image_from_article(item.get("url", ""))
        if image_url:
            item["image_url"] = image_url
            item["image_source"] = item.get("source")
    return items

def child_by_local_name(parent, wanted):
    for child in list(parent):
        if child.tag.rsplit("}", 1)[-1].lower() == wanted.lower():
            return child
    return None


def parse_feed_payload(payload):
    """Parse an RSS/Atom response and reject HTML challenge pages."""
    root = ET.fromstring(payload)
    root_name = root.tag.rsplit("}", 1)[-1].lower()
    if root_name not in ("rss", "feed", "rdf"):
        raise ValueError("Feed endpoint did not return an RSS/Atom document")
    return root


def load_feed_root(url, headers):
    """Fetch publisher feeds with a Chrome-like session, then fall back to urllib."""
    browser_error = None
    if browser_requests is not None:
        try:
            response = browser_requests.get(
                url, headers=headers, impersonate="chrome", timeout=TIMEOUT,
                allow_redirects=True,
            )
            response.raise_for_status()
            return parse_feed_payload(response.content)
        except Exception as exc:
            browser_error = exc

    request = urllib.request.Request(url, headers=headers)
    try:
        with urllib.request.urlopen(request, timeout=TIMEOUT) as response:
            return parse_feed_payload(response.read())
    except Exception:
        if browser_error is not None:
            raise browser_error
        raise


def classify_story_category(title, summary, fallback):
    """Correct obvious cross-category feed leakage using headline evidence."""
    text = clean(f"{title or ''} {summary or ''}").lower()
    sports_terms = (
        r"كرة\s+القدم|مباراة|مباريات|دوري|دوريات|بطولة|بطولات|"
        r"لاعب|مهاجم|مدرب|منتخب|نادي|انتقال|ضم\s+.{0,30}(?:لاعب|مهاجم)|"
        r"برشلونة|ريال\s+مدريد|روما|ليفربول|مانشستر|أرسنال|الأهلي\s+المصري|الزمالك"
    )
    if re.search(sports_terms, text):
        return "sports"
    return fallback


def normalized_title_key(title):
    """Build a conservative exact-title key for cross-feed duplicate removal."""
    value = clean(title).lower()
    value = re.sub(r"[\u064B-\u065F\u0670]", "", value)
    value = re.sub(r"[إأآٱ]", "ا", value)
    value = re.sub(r"[ـ\W_]+", " ", value, flags=re.UNICODE)
    return re.sub(r"\s+", " ", value).strip()


def read_feed(category, source, url):
    headers = {
        "User-Agent": "GAMGAM-News/1.0 (+https://gmalhmdy.github.io/GamGam-Platform/)",
        "Accept": "application/rss+xml, application/atom+xml, application/xml, text/xml",
    }
    root = load_feed_root(url, headers)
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
        source_node = child_by_local_name(entry, "source")
        publisher_name = clean("".join(source_node.itertext())) if source_node is not None else ""
        publisher_name = publisher_name or source
        publisher_home = source_node.attrib.get("url", "") if source_node is not None else ""
        link = resolve_bing_news_url(link)
        item = {
            "category": classify_story_category(title, description, category),
            "title": title[:240],
            "url": link,
            "source": publisher_name,
            "source_url": publisher_home or None,
            "published_at": parse_date(date),
            "summary": description[:650] if description else None,
            "image_url": (entry_image := image_from_entry(entry)),
            "image_source": publisher_name if entry_image else None,
        }
        output.append(item)
    return output

def select_items(items, now=None):
    """Reserve each section, prioritizing only recent image-bearing stories."""
    now = now or datetime.datetime.now(datetime.timezone.utc)
    if now.tzinfo is None:
        now = now.replace(tzinfo=datetime.timezone.utc)
    selected = []
    selected_urls = set()
    counts = {}
    image_priority_hours = {
        "gold": 24,
        "dollar": 24,
        "egypt": 72,
        "sports": 72,
        "accidents": 72,
        "world": 72,
        "arab-currencies": 24,
        "love": 168,
    }

    def has_recent_image(item):
        if not item.get("image_url") or not item.get("published_at"):
            return False
        try:
            published = datetime.datetime.fromisoformat(
                item["published_at"].replace("Z", "+00:00")
            )
            if published.tzinfo is None:
                published = published.replace(tzinfo=datetime.timezone.utc)
        except (TypeError, ValueError):
            return False
        age = now - published.astimezone(datetime.timezone.utc)
        max_age = image_priority_hours.get(item.get("category", "egypt"), 72)
        return datetime.timedelta(0) <= age <= datetime.timedelta(hours=max_age)

    def add_if_room(item):
        category = item.get("category", "egypt")
        limit = CATEGORY_LIMITS.get(category, 5)
        if item["url"] in selected_urls or counts.get(category, 0) >= limit:
            return False
        selected.append(item)
        selected_urls.add(item["url"])
        counts[category] = counts.get(category, 0) + 1
        return True

    # Never let an old or undated image displace current news, especially
    # daily gold and currency coverage.
    for item in items:
        if has_recent_image(item):
            add_if_room(item)

    # Fill each section's remaining capacity with the newest available stories.
    for item in items:
        add_if_room(item)

    if len(selected) < MAX_ITEMS:
        for item in items:
            if item["url"] in selected_urls:
                continue
            selected.append(item)
            selected_urls.add(item["url"])
            if len(selected) >= MAX_ITEMS:
                break

    # Selection may backfill a section with older stories, but their stale or
    # undated publisher images must never remain visible in the published feed.
    for item in selected:
        if item.get("image_url") and not has_recent_image(item):
            item.pop("image_url", None)
            item.pop("image_source", None)

    selected.sort(key=lambda item: item["published_at"] or "", reverse=True)
    return selected[:MAX_ITEMS]


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", required=True)
    args = parser.parse_args()
    collected, failures, seen = [], [], set()
    seen_titles = set()
    feed_diagnostics = []
    for category, source, url in FEEDS:
        try:
            feed_items = read_feed(category, source, url)
            unique_items = 0
            for item in feed_items:
                title_key = normalized_title_key(item.get("title", ""))
                if item["url"] in seen or (title_key and title_key in seen_titles):
                    continue
                seen.add(item["url"])
                if title_key:
                    seen_titles.add(title_key)
                collected.append(item)
                unique_items += 1
            feed_diagnostics.append({
                "category": category,
                "source": source,
                "items_received": len(feed_items),
                "unique_items_added": unique_items,
                "items_with_rss_images": sum(bool(item.get("image_url")) for item in feed_items),
            })
        except Exception as exc:
            failures.append({"source": source, "reason": type(exc).__name__})
            feed_diagnostics.append({
                "category": category,
                "source": source,
                "items_received": 0,
                "unique_items_added": 0,
                "items_with_rss_images": 0,
                "error": type(exc).__name__,
            })
    if len(failures) == len(FEEDS):
        raise SystemExit("All publisher feeds failed; refusing to publish an empty replacement feed.")
    collected.sort(key=lambda item: item["published_at"] or "", reverse=True)
    selected = attach_publisher_images(select_items(collected))
    payload = {
        "generated_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "items": selected,
        "source_failures": failures,
        "feed_diagnostics": feed_diagnostics,
    }
    output = Path(args.output)
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Generated {len(payload['items'])} news items; {len(failures)} source(s) unavailable.")
    for diagnostic in feed_diagnostics:
        print(
            "Feed diagnostic: "
            f"{diagnostic['category']} | {diagnostic['source']} | "
            f"items={diagnostic['items_received']} | "
            f"rss_images={diagnostic['items_with_rss_images']} | "
            f"error={diagnostic.get('error', 'none')}"
        )

if __name__ == "__main__":
    main()
