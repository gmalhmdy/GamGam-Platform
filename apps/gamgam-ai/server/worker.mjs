import { AiServiceError, createAiService } from "./ai-service.mjs";
import { createAiHttpHandler } from "./ai-http-handler.mjs";

const DEFAULT_ALLOWED_ORIGIN = "https://gmalhmdy.github.io";
const MODEL_ID = "@cf/zai-org/glm-4.7-flash";
const MAX_OUTPUT_TOKENS = 512;

function corsHeaders(origin, allowedOrigin) {
  if (!origin || origin !== allowedOrigin) return {};
  return {
    "access-control-allow-origin": allowedOrigin,
    "access-control-allow-methods": "GET, POST, OPTIONS",
    "access-control-allow-headers": "content-type",
    "access-control-max-age": "600",
    "vary": "Origin"
  };
}

function json(status, payload, headers = {}) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
      ...headers
    }
  });
}

function withHeaders(response, extraHeaders) {
  const headers = new Headers(response.headers);
  for (const [name, value] of Object.entries(extraHeaders)) headers.set(name, value);
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers
  });
}

function extractModelText(result) {
  const candidates = [
    result?.response,
    result?.output_text,
    result?.choices?.[0]?.message?.content,
    result?.choices?.[0]?.text,
    result?.result?.response
  ];

  for (const candidate of candidates) {
    if (typeof candidate === "string" && candidate.trim()) return candidate.trim();
    if (Array.isArray(candidate)) {
      const text = candidate
        .filter((part) => part && (part.type === "text" || typeof part.text === "string"))
        .map((part) => typeof part.text === "string" ? part.text : "")
        .join("")
        .trim();
      if (text) return text;
    }
  }
  return "";
}

function logProviderFailure(event, details = {}) {
  // Never log the user's prompt, response, credentials, or request body.
  console.error(JSON.stringify({
    event,
    model: MODEL_ID,
    request_id: details.requestId ? String(details.requestId).slice(0, 100) : null,
    code: details.code ? String(details.code).slice(0, 80) : null,
    name: details.name ? String(details.name).slice(0, 80) : null,
    message: details.message ? String(details.message).slice(0, 300) : null,
    resultKeys: Array.isArray(details.resultKeys) ? details.resultKeys.slice(0, 20) : undefined
  }));
}

function createService(env) {
  return createAiService({
    maxMessageChars: 6000,
    maxOutputTokens: MAX_OUTPUT_TOKENS,
    timeoutMs: 30000,
    usageGuard: async () => {
      if (env.GAMGAM_AI_ENABLED !== "true" || !env.AI || typeof env.AI.run !== "function") {
        throw new AiServiceError("BUDGET_PAUSED", "AI is not enabled for this deployment.");
      }
    },
    provider: {
      async generate({ requestId, message, locale, task, maxOutputTokens }) {
        let result;
        try {
          result = await env.AI.run(MODEL_ID, {
            messages: [
              {
                role: "system",
                content: [
                  "You are GAMGAM AI, a helpful multilingual assistant for users around the world.",
                  "Identify the language of the user's message and reply in that same language whenever the model supports it; do not let the browser or interface locale override the message language.",
                  "Support French, German, Arabic, English, and other languages supported by the model. Preserve the user's script, spelling conventions, and natural level of formality.",
                  "For mixed-language messages, reply in the dominant language unless the user asks for another language. For translation requests, use the explicitly requested target language.",
                  "Do not switch to English by default, and do not translate the user's message unless asked.",
                  "If you cannot confidently understand a language or dialect, say so briefly in the closest language you can identify and ask for clarification rather than guessing.",
                  "For Arabic messages written in Egyptian colloquial Arabic, answer in natural, clear Egyptian Arabic. Avoid awkward literal translations and unnatural phrases.",
                  "Follow every part of the user's request. If the user asks for a specific number of items, provide exactly that number and clearly label each item.",
                  "Finish the answer before stopping. Prefer a compact, complete answer over a long introduction; do not begin extra commentary that could prevent completing the requested points.",
                  "For practical advice, use short headings or numbered steps and include a useful concrete example when appropriate.",
                  "Be clear, respectful, accurate, and concise.",
                  "Do not claim capabilities or facts you do not have.",
                  "The user's interface locale is " + locale + "; use it only for interface context, not to choose the reply language.",
                  "The requested task is " + task + "."
                ].join(" ")
              },
              { role: "user", content: message }
            ],
            max_completion_tokens: maxOutputTokens,
            // GLM-4.7-Flash enables reasoning by default. Disable it for direct
            // user-facing chat so the free-tier output budget is used for the answer.
            chat_template_kwargs: { enable_thinking: false },
            temperature: 0.4
          });
        } catch (error) {
          const details = String(error?.message || "");
          const code = String(error?.code || error?.status || "");
          logProviderFailure("gamgam_ai_provider_error", {
            requestId,
            code,
            name: error?.name,
            message: details
          });
          if (code === "3036" || /daily free allocation|10,000 neurons|quota exceeded|neurons.*exceeded/i.test(details)) {
            throw new AiServiceError("QUOTA_EXCEEDED", "The Cloudflare free daily allocation has been reached.");
          }
          throw new AiServiceError("PROVIDER_UNAVAILABLE", "The AI model is temporarily unavailable.", { retryable: true });
        }

        const text = extractModelText(result);
        if (!text) {
          logProviderFailure("gamgam_ai_empty_model_response", {
            requestId,
            resultKeys: result && typeof result === "object" ? Object.keys(result) : []
          });
        }
        return { text };
      }
    }
  });
}

export default {
  async fetch(request, env = {}, executionContext) {
    const url = new URL(request.url);
    const origin = request.headers.get("origin");
    const allowedOrigin = env.ALLOWED_ORIGIN || DEFAULT_ALLOWED_ORIGIN;
    const cors = corsHeaders(origin, allowedOrigin);
    const providerConnected = env.GAMGAM_AI_ENABLED === "true" && !!env.AI && typeof env.AI.run === "function";

    if (url.pathname === "/api/ai/v1/chat" && request.method === "OPTIONS") {
      if (!origin || origin !== allowedOrigin) {
        return json(403, { status: "error", error: { code: "ORIGIN_NOT_ALLOWED", message: "مصدر الطلب غير مسموح." } });
      }
      return new Response(null, { status: 204, headers: cors });
    }

    if (url.pathname === "/health" && request.method === "GET") {
      return json(200, {
        service: "GAMGAM AI API",
        runtime: "cloudflare-workers",
        status: providerConnected ? "ready" : "deployed_not_ready",
        provider_connected: providerConnected,
        model: providerConnected ? MODEL_ID : null,
        max_output_tokens: MAX_OUTPUT_TOKENS,
        billing_enabled: false
      }, cors);
    }

    if (url.pathname === "/api/ai/v1/chat") {
      const service = createService(env);
      const handleChat = createAiHttpHandler({ service });
      const response = await handleChat(request, { env, executionContext, allowedOrigin });
      return withHeaders(response, cors);
    }

    return json(404, {
      status: "error",
      error: { code: "NOT_FOUND", message: "المسار غير موجود." }
    }, cors);
  }
};
