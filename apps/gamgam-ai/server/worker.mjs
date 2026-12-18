import { AiServiceError, createAiService } from "./ai-service.mjs";
import { createAiHttpHandler } from "./ai-http-handler.mjs";

// The runtime is intentionally fail-closed until a provider and approved
// budget/quota policy are configured. No external provider is contacted.
const service = createAiService({
  provider: {
    async generate() {
      throw new AiServiceError(
        "PROVIDER_UNAVAILABLE",
        "No AI provider is configured."
      );
    }
  },
  usageGuard: async () => {
    throw new AiServiceError(
      "BUDGET_PAUSED",
      "AI provider setup and budget approval are still pending."
    );
  }
});

const handleChat = createAiHttpHandler({ service });

function json(status, payload) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff"
    }
  });
}

export default {
  async fetch(request, env, executionContext) {
    const url = new URL(request.url);

    if (url.pathname === "/health" && request.method === "GET") {
      return json(200, {
        service: "GAMGAM AI API",
        runtime: "cloudflare-workers",
        status: "deployed_not_ready",
        provider_connected: false,
        billing_enabled: false
      });
    }

    if (url.pathname === "/api/ai/v1/chat") {
      return handleChat(request, { env, executionContext });
    }

    return json(404, {
      status: "error",
      error: { code: "NOT_FOUND", message: "المسار غير موجود." }
    });
  }
};
