import { AiServiceError, createAiService } from "./ai-service.mjs";
import { createAiHttpHandler } from "./ai-http-handler.mjs";

const DEFAULT_ALLOWED_ORIGIN = "https://gmalhmdy.github.io";

// The runtime remains fail-closed until a provider and an approved free-tier
// quota/budget policy are configured. No external provider is contacted.
const service = createAiService({
  provider: {
    async generate() {
      throw new AiServiceError("PROVIDER_UNAVAILABLE", "No AI provider is configured.");
    }
  },
  usageGuard: async () => {
    throw new AiServiceError("BUDGET_PAUSED", "AI provider setup and budget approval are still pending.");
  }
});

const handleChat = createAiHttpHandler({ service });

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

export default {
  async fetch(request, env = {}, executionContext) {
    const url = new URL(request.url);
    const origin = request.headers.get("origin");
    const allowedOrigin = env.ALLOWED_ORIGIN || DEFAULT_ALLOWED_ORIGIN;
    const cors = corsHeaders(origin, allowedOrigin);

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
        status: "deployed_not_ready",
        provider_connected: false,
        billing_enabled: false
      }, cors);
    }

    if (url.pathname === "/api/ai/v1/chat") {
      const response = await handleChat(request, { env, executionContext, allowedOrigin });
      return withHeaders(response, cors);
    }

    return json(404, {
      status: "error",
      error: { code: "NOT_FOUND", message: "المسار غير موجود." }
    }, cors);
  }
};
