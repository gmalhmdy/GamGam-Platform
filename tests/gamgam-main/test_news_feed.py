import io
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts"))
import build_news_feed as feed


RSS = b'<?xml version="1.0"?><rss version="2.0"><channel><title>Test</title></channel></rss>'


class FakeResponse:
    def __init__(self, content):
        self.content = content

    def raise_for_status(self):
        return None


class FakeBrowser:
    def __init__(self, response=None, error=None):
        self.response = response
        self.error = error
        self.calls = []

    def get(self, url, **kwargs):
        self.calls.append((url, kwargs))
        if self.error:
            raise self.error
        return self.response


class NewsFeedFetchTests(unittest.TestCase):
    def test_feed_uses_chrome_session_when_available(self):
        browser = FakeBrowser(response=FakeResponse(RSS))
        with patch.object(feed, "browser_requests", browser), patch.object(
            feed.urllib.request, "urlopen", side_effect=AssertionError("fallback should not run")
        ):
            root = feed.load_feed_root("https://publisher.example/rss", {"Accept": "application/rss+xml"})

        self.assertEqual(root.tag, "rss")
        self.assertEqual(len(browser.calls), 1)
        self.assertEqual(browser.calls[0][1]["impersonate"], "chrome")
        self.assertTrue(browser.calls[0][1]["allow_redirects"])

    def test_urllib_is_used_when_browser_session_fails(self):
        browser = FakeBrowser(error=RuntimeError("browser request blocked"))
        with patch.object(feed, "browser_requests", browser), patch.object(
            feed.urllib.request, "urlopen", return_value=io.BytesIO(RSS)
        ) as fallback:
            root = feed.load_feed_root("https://publisher.example/rss", {"Accept": "application/rss+xml"})

        self.assertEqual(root.tag, "rss")
        fallback.assert_called_once()

    def test_html_challenge_is_not_accepted_as_a_feed(self):
        with self.assertRaises(ValueError):
            feed.parse_feed_payload(b"<html><title>Access denied</title></html>")

    def test_select_items_reserves_publisher_images_before_unillustrated_results(self):
        items = [
            {"category": "sports", "url": "https://news.example/latest", "published_at": "2026-12-18T06:00:00+00:00"},
            {"category": "sports", "url": "https://publisher.example/photo-1", "published_at": "2026-12-17T20:00:00+00:00", "image_url": "https://publisher.example/photo-1.jpg"},
            {"category": "sports", "url": "https://publisher.example/photo-2", "published_at": "2026-12-17T19:00:00+00:00", "image_url": "https://publisher.example/photo-2.jpg"},
        ]
        # Pin the clock so the 72-hour sports image-priority window is deterministic.
        now = feed.datetime.datetime.fromisoformat("2026-12-18T06:00:00+00:00")
        selected = feed.select_items(items, now=now)
        self.assertEqual(
            {item["url"] for item in selected},
            {"https://news.example/latest", "https://publisher.example/photo-1", "https://publisher.example/photo-2"},
        )
        self.assertEqual(sum(bool(item.get("image_url")) for item in selected), 2)

    def test_select_items_does_not_prioritize_stale_price_images(self):
        now = feed.datetime.datetime.fromisoformat("2026-12-18T06:00:00+00:00")
        items = [
            {"category": "gold", "url": f"https://news.example/current-{i}", "published_at": "2026-12-18T05:00:00+00:00"}
            for i in range(15)
        ]
        items.append({
            "category": "gold",
            "url": "https://publisher.example/stale-gold",
            "published_at": "2026-12-15T06:00:00+00:00",
            "image_url": "https://publisher.example/stale-gold.jpg",
        })
        items.append({
            "category": "gold",
            "url": "https://publisher.example/fresh-gold",
            "published_at": "2026-12-18T04:00:00+00:00",
            "image_url": "https://publisher.example/fresh-gold.jpg",
        })
        selected = feed.select_items(items, now=now)
        gold_urls = [
            item["url"] for item in selected
            if item.get("category") == "gold"
        ]
        self.assertIn("https://publisher.example/fresh-gold", gold_urls)
        # The section quota is filled by current stories; stale items may only
        # appear in the global backfill after the section's current-news quota.
        self.assertNotIn("https://publisher.example/stale-gold", gold_urls[:feed.CATEGORY_LIMITS["gold"]])

    def test_selected_backfill_keeps_old_story_but_removes_expired_image(self):
        now = feed.datetime.datetime.fromisoformat("2026-12-18T06:00:00+00:00")
        items = [
            {
                "category": "gold",
                "url": f"https://news.example/current-{i}",
                "published_at": "2026-12-18T05:00:00+00:00",
            }
            for i in range(15)
        ]
        items.append({
            "category": "gold",
            "url": "https://publisher.example/old-gold",
            "published_at": "2026-12-15T06:00:00+00:00",
            "image_url": "https://publisher.example/old-gold.jpg",
            "image_source": "Publisher",
        })
        selected = feed.select_items(items, now=now)
        old_story = next(item for item in selected if item["url"].endswith("/old-gold"))
        self.assertEqual(old_story["published_at"], "2026-12-15T06:00:00+00:00")
        self.assertNotIn("image_url", old_story)
        self.assertNotIn("image_source", old_story)

    def test_selected_story_with_undated_image_does_not_publish_that_image(self):
        now = feed.datetime.datetime.fromisoformat("2026-12-18T06:00:00+00:00")
        items = [{
            "category": "gold",
            "url": "https://publisher.example/undated-gold",
            "published_at": None,
            "image_url": "https://publisher.example/undated-gold.jpg",
            "image_source": "Publisher",
        }]
        selected = feed.select_items(items, now=now)
        self.assertEqual(len(selected), 1)
        self.assertNotIn("image_url", selected[0])
        self.assertNotIn("image_source", selected[0])

    def test_bing_news_image_text_is_read_without_inventing_a_fallback(self):
        xml = b'''<rss xmlns:News="urn:publisher:news"><channel><item>
          <News:Image>https://images.example.test/story.jpg</News:Image>
        </item></channel></rss>'''
        import xml.etree.ElementTree as ET
        entry = ET.fromstring(xml).find(".//item")
        self.assertEqual(feed.image_from_entry(entry), "https://images.example.test/story.jpg")
        self.assertIsNone(feed.image_from_entry(ET.fromstring(b"<item><title>No image</title></item>")))


if __name__ == "__main__":
    unittest.main()
