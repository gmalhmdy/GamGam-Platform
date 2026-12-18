import test from "node:test";
import assert from "node:assert/strict";
import worker from "../../apps/gamgam-ai/server/worker.mjs";

const pagesOrigin = "https://gmalhmdy.github.io";

test("health endpoint clearly reports that no provider is connected", async () => {
  const response = await worker.fetch(new Request("https://ai.example/health"));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    service: "GAMGAM AI API",
    runtime: "cloudflare-workers",
    status: "deployed_not_ready",
    provider_connected: false,
    billing_enabled: false
  });
});

test("GAMGAM Pages origin can preflight the chat endpoint", async () => {
  const response = await worker.fetch(new Request("https://ai.example/api/ai/v1/chat", {
    method: "OPTIONS",
    headers: {
      origin: pagesOrigin,
      "access-control-request-method": "POST",
      "access-control-request-headers": "content-type"
    }
  }), { ALLOWED_ORIGIN: pagesOrigin });

  assert.equal(response.status, 204);
  assert.equal(response.headers.get("access-control-allow-origin"), pagesOrigin);
  assert.match(response.headers.get("access-control-allow-methods"), /POST/);
});

test("chat endpoint allows the Pages origin but remains fail-closed", async () => {
  const response = await worker.fetch(new Request("https://ai.example/api/ai/v1/chat", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: pagesOrigin
    },
    body: JSON.stringify({
      request_id: "worker-test-123",
      message: "مرحبا",
      locale: "ar-EG",
      task: "chat"
    })
  }), { ALLOWED_ORIGIN: pagesOrigin });

  assert.equal(response.status, 503);
  assert.equal(response.headers.get("access-control-allow-origin"), pagesOrigin);
  const body = await response.json();
  assert.equal(body.status, "error");
  assert.equal(body.error.code, "BUDGET_PAUSED");
  assert.equal("answer" in body, false);
});

test("unapproved browser origins are rejected", async () => {
  const response = await worker.fetch(new Request("https://ai.example/api/ai/v1/chat", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: "https://attacker.example"
    },
    body: JSON.stringify({
      request_id: "worker-test-456",
      message: "hello",
      locale: "en",
      task: "chat"
    })
  }), { ALLOWED_ORIGIN: pagesOrigin });

  assert.equal(response.status, 403);
});

test("unknown paths are not exposed", async () => {
  const response = await worker.fetch(new Request("https://ai.example/private"));
  assert.equal(response.status, 404);
});
