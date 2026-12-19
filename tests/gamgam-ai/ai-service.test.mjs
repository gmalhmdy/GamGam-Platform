import test from "node:test";
import assert from "node:assert/strict";
import { AiServiceError, createAiService } from "../../apps/gamgam-ai/server/ai-service.mjs";

const validRequest = {
  request_id: "request-123456",
  message: "  اشرح لي الفكرة ببساطة  ",
  locale: "ar-EG",
  task: "explain"
};

test("passes normalized Arabic requests through the provider-neutral adapter", async () => {
  let providerInput;
  const service = createAiService({
    provider: {
      async generate(input) {
        providerInput = input;
        return { text: "  شرح مبسط  ", usage: { inputTokens: 9 } };
      }
    },
    maxOutputTokens: 700
  });

  const response = await service.handleChat(validRequest);

  assert.deepEqual(providerInput, {
    requestId: "request-123456",
    message: "اشرح لي الفكرة ببساطة",
    locale: "ar-EG",
    task: "explain",
    maxOutputTokens: 700,
    timeoutMs: 30000
  });
  assert.deepEqual(response, {
    request_id: "request-123456",
    status: "completed",
    answer: "شرح مبسط",
    provider_status: "available"
  });
  assert.equal("usage" in response, false);
});

test("runs the usage guard before calling the provider", async () => {
  const calls = [];
  const service = createAiService({
    usageGuard: async (details) => {
      calls.push("guard");
      assert.equal(details.messageLength, validRequest.message.trim().length);
      throw new AiServiceError("QUOTA_EXCEEDED", "Quota reached.");
    },
    provider: {
      async generate() {
        calls.push("provider");
        return { text: "should not run" };
      }
    }
  });

  await assert.rejects(
    service.handleChat(validRequest),
    (error) => error instanceof AiServiceError && error.code === "QUOTA_EXCEEDED"
  );
  assert.deepEqual(calls, ["guard"]);
});

test("rejects unsupported tasks and oversized messages before provider access", async () => {
  let providerCalled = false;
  const service = createAiService({
    maxMessageChars: 12,
    provider: {
      async generate() {
        providerCalled = true;
        return { text: "unexpected" };
      }
    }
  });

  await assert.rejects(
    service.handleChat({ ...validRequest, message: "سؤال", task: "browse" }),
    (error) => error.code === "INVALID_REQUEST"
  );
  await assert.rejects(
    service.handleChat({ ...validRequest, message: "هذه رسالة أطول من الحد" }),
    (error) => error.code === "MESSAGE_TOO_LARGE"
  );
  assert.equal(providerCalled, false);
});

test("normalizes provider failures without exposing provider internals", async () => {
  const service = createAiService({
    provider: {
      async generate() {
        throw new Error("secret provider endpoint and token");
      }
    }
  });

  await assert.rejects(
    service.handleChat(validRequest),
    (error) => {
      assert.equal(error.code, "PROVIDER_UNAVAILABLE");
      assert.equal(error.retryable, true);
      assert.equal(error.message.includes("token"), false);
      return true;
    }
  );
});

test("rejects an empty provider response", async () => {
  const service = createAiService({
    provider: { async generate() { return { text: "  " }; } }
  });

  await assert.rejects(
    service.handleChat(validRequest),
    (error) => error.code === "PROVIDER_UNAVAILABLE"
  );
});

test("does not create a conversation store or retain request text in the response", async () => {
  const service = createAiService({
    provider: { async generate() { return { text: "تم" }; } }
  });

  const response = await service.handleChat(validRequest);
  assert.deepEqual(Object.keys(response).sort(), [
    "answer", "provider_status", "request_id", "status"
  ]);
});
