import test from "node:test";
import assert from "node:assert/strict";
import { webcrypto } from "node:crypto";
import PostalMime from "postal-mime";
import { createInboundEmailHandler } from "../../apps/gamgam-mail/inbound-worker/handler.mjs";

test("pinned PostalMime parses a real MIME message and feeds the inbound handler", async () => {
  const raw = [
    "Authentication-Results: mx.cloudflare.net; spf=pass; dkim=pass; dmarc=pass header.from=example.net",
    "From: Sender <sender@example.net>",
    "To: alpha@gamgam.com",
    "Date: Thu, 24 Dec 2026 17:00:00 +0000",
    "Message-ID: <postal-mime-fixture@example.net>",
    "Subject: Real parser integration",
    "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=UTF-8",
    "Content-Transfer-Encoding: 8bit",
    "",
    "This body came from a real MIME fixture."
  ].join("\r\n");
  const parsed = await PostalMime.parse(new TextEncoder().encode(raw));
  assert.ok(Array.isArray(parsed.headers));
  assert.equal(parsed.headers[0]?.key, "authentication-results");
  assert.match(parsed.headers[0]?.value || "", /^mx\\.cloudflare\\.net;/);
  assert.equal(parsed.messageId, "<postal-mime-fixture@example.net>");
  assert.equal(parsed.subject, "Real parser integration");
  assert.equal(parsed.text, "This body came from a real MIME fixture.");
  assert.deepEqual(parsed.attachments, []);

  const stored = [];
  const handler = createInboundEmailHandler({
    parseEmail: (bytes) => PostalMime.parse(bytes),
    createRepository: () => ({
      async hasActiveMailboxAddress(address) { return address === "alpha@gamgam.com"; },
      async ingestInbound(record) { stored.push(record); return { duplicate: false }; }
    }),
    cryptoProvider: webcrypto,
    now: () => 1800000000
  });
  const envelope = {
    from: "sender@example.net",
    to: "alpha@gamgam.com",
    rawSize: new TextEncoder().encode(raw).byteLength,
    raw: new ReadableStream({
      start(controller) {
        controller.enqueue(new TextEncoder().encode(raw));
        controller.close();
      }
    }),
    setReject(reason) { throw new Error("Unexpected rejection: " + reason); }
  };
  assert.deepEqual(await handler(envelope, {
    GAMGAM_MAIL_INBOUND_ENABLED: "true",
    GAMGAM_MAIL_SCHEMA_READY: "true",
    GAMGAM_MAIL_DOMAIN: "gamgam.com",
    GAMGAM_MAIL_DB: { prepare() {} }
  }), { accepted: true, duplicate: false });
  assert.equal(stored.length, 1);
  assert.equal(stored[0].from, "sender@example.net");
  assert.equal(stored[0].subject, "Real parser integration");
  assert.equal(stored[0].textBody, "This body came from a real MIME fixture.");
});
