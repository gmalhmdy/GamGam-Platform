import test from "node:test";
import assert from "node:assert/strict";
import { createAiService, AiServiceError } from "../../apps/gamgam-ai/server/ai-service.mjs";
import { createAiHttpHandler } from "../../apps/gamgam-ai/server/ai-http-handler.mjs";

function makeHandler(overrides = {}) {
  const service = createAiService({
    provider: { async generate({ message }) { return { text: `رد: ${message}` }; } },
    ...overrides
  });
  return createAiHttpHandler({ service });
}

function post(body, headers = {}) {
  return new Request("https://gamgam.example/api/ai/v1/chat", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body
  });
}

test("serves a valid same-origin JSON request through the service", async () => {
  const handler = makeHandler();
  const response = await handler(post(JSON.stringify({
    request_id: "request-123456",
    message: "مرحبا",
    locale: "ar-EG",
    task: "chat"
  }), { origin: "https://gamgam.example" }));

  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.deepEqual(await response.json(), {
    request_id: "request-123456",
    status: "completed",
    answer: "رد: مرحبا",
    provider_status: "available"
  });
});

test("rejects non-POST methods and cross-origin browser requests", async () => {
  const handler = makeHandler();
  const getResponse = await handler(new Request("https://gamgam.example/api/ai/v1/chat"));
  assert.equal(getResponse.status, 405);

  const crossOrigin = await handler(post("{}", { origin: "https://attacker.example" }));
  assert.equal(crossOrigin.status, 403);
  assert.equal((await crossOrigin.json()).error.code, "ORIGIN_NOT_ALLOWED");
});

test("rejects non-JSON and malformed JSON without calling the provider", async () => {
  let called = false;
  const service = createAiService({
    provider: { async generate() { called = true; return { text: "no" }; } }
  });
  const handler = createAiHttpHandler({ service });

  const media = await handler(new Request("https://gamgam.example/api/ai/v1/chat", {
    method: "POST", headers: { "content-type": "text/plain" }, body: "hello"
  }));
  assert.equal(media.status, 415);

  const malformed = await handler(post("{"));
  assert.equal(malformed.status, 400);
  assert.equal(called, false);
});

test("bounds request body size before JSON parsing", async () => {
  const handler = createAiHttpHandler({ service: {
    async handleChat() { throw new Error("must not run"); }
  }, maxBodyBytes: 1024 });

  const response = await handler(post(JSON.stringify({ message: "x".repeat(1200) })));
  assert.equal(response.status, 413);
  assert.equal((await response.json()).error.code, "MESSAGE_TOO_LARGE");
});

test("maps quota errors to a safe client response without provider details", async () => {
  const service = {
    async handleChat() {
      throw new AiServiceError("QUOTA_EXCEEDED", "private internal quota metadata");
    }
  };
  const handler = createAiHttpHandler({ service });
  const response = await handler(post(JSON.stringify({
    request_id: "request-123456", message: "hello"
  })));

  assert.equal(response.status, 429);
  const body = await response.json();
  assert.equal(body.error.message.includes("private"), false);
  assert.equal(body.request_id, "request-123456");
});

test("does not expose unexpected server exception details", async () => {
  const handler = createAiHttpHandler({
    service: { async handleChat() { throw new Error("secret key material"); } }
  });
  const response = await handler(post(JSON.stringify({
    request_id: "request-123456", message: "hello"
  })));

  assert.equal(response.status, 500);
  assert.equal((await response.text()).includes("secret key material"), false);
});
