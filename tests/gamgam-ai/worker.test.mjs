import test from "node:test";
import assert from "node:assert/strict";
import worker, { detectMessageLanguage } from "../../apps/gamgam-ai/server/worker.mjs";

const pagesOrigin = "https://gmalhmdy.github.io";
const enabledEnv = {
  ALLOWED_ORIGIN: pagesOrigin,
  GAMGAM_AI_ENABLED: "true",
  AI: {
    async run(model, input) {
      assert.equal(model, "@cf/zai-org/glm-4.7-flash");
      assert.equal(input.max_completion_tokens, 512);
      assert.deepEqual(input.chat_template_kwargs, { enable_thinking: false });
      return { response: "أهلًا! أنا مساعد GAMGAM AI." };
    }
  }
};

test("message language detection ignores interface locale and recognizes supported scripts", () => {
  assert.deepEqual(detectMessageLanguage("Explain artificial intelligence in simple terms and give me one practical everyday example."), { code: "en", name: "English" });
  assert.deepEqual(detectMessageLanguage("Bonjour, comment allez-vous ?"), { code: "fr", name: "French" });
  assert.deepEqual(detectMessageLanguage("Guten Morgen, wie geht es Ihnen?"), { code: "de", name: "German" });
  assert.deepEqual(detectMessageLanguage("اشرح الذكاء الاصطناعي ببساطة"), { code: "ar", name: "Arabic" });
  assert.deepEqual(detectMessageLanguage("人工知能について簡単に説明してください。"), { code: "ja", name: "Japanese" });
});

test("health endpoint reports the configured model without enabling billing", async () => {
  const response = await worker.fetch(new Request("https://ai.example/health"), enabledEnv);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    service: "GAMGAM AI API",
    runtime: "cloudflare-workers",
    status: "ready",
    provider_connected: true,
    model: "@cf/zai-org/glm-4.7-flash",
    max_output_tokens: 512,
    billing_enabled: false
  });
});

test("health remains not-ready if the AI binding is absent", async () => {
  const response = await worker.fetch(new Request("https://ai.example/health"), {});
  const body = await response.json();
  assert.equal(body.status, "deployed_not_ready");
  assert.equal(body.provider_connected, false);
  assert.equal(body.billing_enabled, false);
});

test("GAMGAM Pages origin can preflight the chat endpoint", async () => {
  const response = await worker.fetch(new Request("https://ai.example/api/ai/v1/chat", {
    method: "OPTIONS",
    headers: {
      origin: pagesOrigin,
      "access-control-request-method": "POST",
      "access-control-request-headers": "content-type"
    }
  }), enabledEnv);

  assert.equal(response.status, 204);
  assert.equal(response.headers.get("access-control-allow-origin"), pagesOrigin);
  assert.match(response.headers.get("access-control-allow-methods"), /POST/);
});

test("chat calls the selected model with the expanded complete-answer budget", async () => {
  let capturedInput;
  const env = {
    ...enabledEnv,
    AI: {
      async run(model, input) {
        capturedInput = input;
        return { response: "أولًا: التسويق بالمحتوى. ثانيًا: مجموعات البيع. ثالثًا: متجر إلكتروني بسيط." };
      }
    }
  };
  const response = await worker.fetch(new Request("https://ai.example/api/ai/v1/chat", {
    method: "POST",
    headers: { "content-type": "application/json", origin: pagesOrigin },
    body: JSON.stringify({
      request_id: "worker-test-123",
      message: "اقترح 3 طرق عملية للتسويق واشرحها باللهجة المصرية",
      locale: "ar-EG",
      task: "chat"
    })
  }), env);

  assert.equal(response.status, 200);
  assert.equal(response.headers.get("access-control-allow-origin"), pagesOrigin);
  const body = await response.json();
  assert.equal(body.status, "completed");
  assert.match(body.answer, /أولًا/);
  assert.match(body.answer, /ثالثًا/);
  assert.equal(capturedInput.max_completion_tokens, 512);
  const systemPrompt = capturedInput.messages[0].content;
  assert.match(systemPrompt, /natural, clear Egyptian Arabic/);
  assert.match(systemPrompt, /exactly that number/);
  assert.match(systemPrompt, /computer systems designed and trained using data/);
  assert.match(systemPrompt, /Do not call it a supercomputer/);
  assert.match(systemPrompt, /Distinguish model training from using a trained model/);
  assert.match(systemPrompt, /training for a particular model version is generally completed before that version is deployed/);
  assert.match(systemPrompt, /Do not claim that training can only happen once/);
  assert.match(systemPrompt, /online or continual learning/);
  assert.match(systemPrompt, /clear realistic example such as spam filtering/);
  assert.match(systemPrompt, /Finish the answer before stopping/);
});

test("French and German messages keep their own language regardless of interface locale", async () => {
  const captured = [];
  const env = {
    ...enabledEnv,
    AI: {
      async run(model, input) {
        captured.push(input);
        return { response: "language test response" };
      }
    }
  };

  for (const [message, locale] of [
    ["Bonjour, comment allez-vous ?", "ar-EG"],
    ["Guten Morgen, wie geht es Ihnen?", "en-US"],
    ["Explain artificial intelligence in simple terms and give me one practical everyday example.", "ar-EG"],
    ["اشرح الذكاء الاصطناعي ببساطة", "en-US"]
  ]) {
    const response = await worker.fetch(new Request("https://ai.example/api/ai/v1/chat", {
      method: "POST",
      headers: { "content-type": "application/json", origin: pagesOrigin },
      body: JSON.stringify({
        request_id: "worker-language-test-" + captured.length,
        message,
        locale,
        task: "chat"
      })
    }), env);
    assert.equal(response.status, 200);
  }

  assert.equal(captured.length, 4);
  for (const input of captured) {
    const systemPrompt = input.messages[0].content;
    assert.match(systemPrompt, /same language/);
    assert.match(systemPrompt, /mandatory and takes priority/);
    assert.match(systemPrompt, /do not let the browser or interface locale override/);
    assert.match(systemPrompt, /French, German, Arabic, English/);
    assert.match(systemPrompt, /explicitly requested target language/);
  }
  assert.match(captured[0].messages[0].content, /French \(fr\)/);
  assert.match(captured[1].messages[0].content, /German \(de\)/);
  assert.match(captured[2].messages[0].content, /English \(en\)/);
  assert.match(captured[3].messages[0].content, /Arabic \(ar\)/);
});
test("provider failure logs the request ID without logging the prompt", async () => {
  const requestId = "worker-provider-failure-123";
  const originalError = console.error;
  const logLines = [];
  console.error = (line) => logLines.push(String(line));
  try {
    const env = {
      ...enabledEnv,
      AI: {
        async run() {
          throw Object.assign(new Error("provider unavailable"), { code: "UPSTREAM_FAILURE" });
        }
      }
    };
    const response = await worker.fetch(new Request("https://ai.example/api/ai/v1/chat", {
      method: "POST",
      headers: { "content-type": "application/json", origin: pagesOrigin },
      body: JSON.stringify({
        request_id: requestId,
        message: "PRIVATE_PROMPT_SHOULD_NOT_BE_LOGGED",
        locale: "ar-EG",
        task: "chat"
      })
    }), env);
    assert.equal(response.status, 503);
    assert.equal((await response.json()).error.code, "PROVIDER_UNAVAILABLE");
    assert.equal(logLines.length, 1);
    const log = JSON.parse(logLines[0]);
    assert.equal(log.request_id, requestId);
    assert.equal(log.event, "gamgam_ai_provider_error");
    assert.equal(log.message, "provider unavailable");
    assert.ok(!logLines[0].includes("PRIVATE_PROMPT_SHOULD_NOT_BE_LOGGED"));
  } finally {
    console.error = originalError;
  }
});

test("daily free allocation errors are returned as a clear quota response", async () => {
  const env = {
    ...enabledEnv,
    AI: {
      async run() {
        const error = new Error("You have used up your daily free allocation of 10,000 neurons.");
        error.code = 3036;
        throw error;
      }
    }
  };
  const response = await worker.fetch(new Request("https://ai.example/api/ai/v1/chat", {
    method: "POST",
    headers: { "content-type": "application/json", origin: pagesOrigin },
    body: JSON.stringify({
      request_id: "worker-quota-123",
      message: "مرحبا",
      locale: "ar-EG",
      task: "chat"
    })
  }), env);
  assert.equal(response.status, 429);
  assert.equal((await response.json()).error.code, "QUOTA_EXCEEDED");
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
  }), enabledEnv);

  assert.equal(response.status, 403);
});

test("unknown paths are not exposed", async () => {
  const response = await worker.fetch(new Request("https://ai.example/private"));
  assert.equal(response.status, 404);
});
