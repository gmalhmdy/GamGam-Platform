import test from "node:test";
import assert from "node:assert/strict";
import worker from "../../apps/gamgam-ai/server/worker.mjs";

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

test("chat endpoint fails closed and does not return a fake AI answer", async () => {
  const response = await worker.fetch(new Request("https://ai.example/api/ai/v1/chat", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: "https://ai.example"
    },
    body: JSON.stringify({
      request_id: "worker-test-123",
      message: "مرحبا",
      locale: "ar-EG",
      task: "chat"
    })
  }));

  assert.equal(response.status, 503);
  const body = await response.json();
  assert.equal(body.status, "error");
  assert.equal(body.error.code, "BUDGET_PAUSED");
  assert.equal("answer" in body, false);
});

test("unknown paths are not exposed", async () => {
  const response = await worker.fetch(new Request("https://ai.example/private"));
  assert.equal(response.status, 404);
});
