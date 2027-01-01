import { AiServiceError, createAiService } from "./ai-service.mjs";
import { createAiHttpHandler } from "./ai-http-handler.mjs";

const DEFAULT_ALLOWED_ORIGIN = "https://gmalhmdy.github.io";
const MODEL_ID = "@cf/zai-org/glm-4.7-flash";
const MAX_OUTPUT_TOKENS = 512;

const LANGUAGE_WORDS = {
  en: new Set(["the","and","is","are","you","your","what","how","why","please","explain","give","me","one","with","for","from","this","that","in","of","to","a","an","simple","terms","example","everyday"]),
  fr: new Set(["bonjour","merci","comment","vous","êtes","etre","je","suis","avec","pour","une","des","les","est","dans","que","quoi","pourquoi","expliquer"]),
  de: new Set(["hallo","guten","morgen","danke","bitte","wie","geht","ihnen","ich","und","ist","sind","der","die","das","ein","eine","mit","für","nicht","was","warum"]),
  es: new Set(["hola","gracias","cómo","como","estás","estas","que","qué","por","para","una","uno","los","las","del","con","es","son","explica","dame"]),
  it: new Set(["ciao","grazie","come","stai","sono","che","per","una","uno","con","del","della","il","la","gli","spiega"]),
  pt: new Set(["olá","obrigado","obrigada","como","você","voce","está","esta","que","para","uma","com","não","nao","explica"]),
  nl: new Set(["hallo","dank","jij","je","het","een","van","voor","niet","hoe","waarom","wat"]),
  tr: new Set(["merhaba","teşekkür","nasıl","için","bir","ve","değil","nedir","açıkla"]),
  pl: new Set(["cześć","dzień","dobry","dziękuję","jak","jest","się","nie","proszę","dlaczego"])
};
const LANGUAGE_NAMES = { ar:"Arabic", en:"English", fr:"French", de:"German", es:"Spanish", it:"Italian", pt:"Portuguese", nl:"Dutch", tr:"Turkish", pl:"Polish", ru:"Russian", uk:"Ukrainian", el:"Greek", he:"Hebrew", hi:"Hindi", ja:"Japanese", ko:"Korean", zh:"Chinese" };

export function detectMessageLanguage(message) {
  const text = String(message || "");
  const counts = [
    ["ar",(text.match(/[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/g)||[]).length],
    ["ru",(text.match(/[\u0400-\u04FF]/g)||[]).length],
    ["el",(text.match(/[\u0370-\u03FF]/g)||[]).length],
    ["he",(text.match(/[\u0590-\u05FF]/g)||[]).length],
    ["hi",(text.match(/[\u0900-\u097F]/g)||[]).length],
    ["ja",(text.match(/[\u3040-\u30FF]/g)||[]).length],
    ["ko",(text.match(/[\uAC00-\uD7AF]/g)||[]).length],
    ["zh",(text.match(/[\u4E00-\u9FFF]/g)||[]).length]
  ].sort((a,b)=>b[1]-a[1]);
  const latinCount = (text.match(/[A-Za-zÀ-ÖØ-öø-ÿ]/g)||[]).length;
  if (counts[0][1] >= 2 && counts[0][1] >= latinCount) return {code:counts[0][0],name:LANGUAGE_NAMES[counts[0][0]]};
  if (latinCount > 0) {
    const words = text.toLocaleLowerCase().match(/[\p{L}]+/gu) || [];
    const scores = Object.entries(LANGUAGE_WORDS).map(([code,dictionary])=>({code,score:words.reduce((sum,word)=>sum+(dictionary.has(word)?1:0),0)})).sort((a,b)=>b.score-a.score);
    const winner = scores[0];
    if (winner && winner.score > 0) return {code:winner.code,name:LANGUAGE_NAMES[winner.code]};
    return {code:"en",name:"English"};
  }
  if (counts[0][1] > 0) return {code:counts[0][0],name:LANGUAGE_NAMES[counts[0][0]]};
  return {code:"en",name:"English"};
}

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
        const detectedLanguage = detectMessageLanguage(message);
        let result;
        try {
          result = await env.AI.run(MODEL_ID, {
            messages: [
              {
                role: "system",
                content: [
                  "You are GAMGAM AI, a helpful multilingual assistant for users around the world.",
                  "The detected language of the user message is " + detectedLanguage.name + " (" + detectedLanguage.code + "). Reply in " + detectedLanguage.name + " unless the user explicitly requests a different target language for translation or another output.",
                  "This language instruction is mandatory and takes priority over the browser, interface locale, and any default language tendency.",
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
                  "For explanations of artificial intelligence, describe it accurately as computer systems designed and trained using data and methods to perform tasks such as recognizing patterns, making predictions, or generating content. Do not call it a supercomputer, claim that it learns entirely by itself, or imply that it necessarily learns from each interaction. Distinguish model training from using a trained model when relevant, and avoid overstating its abilities.",
                  "Explain that training for a particular model version is generally completed before that version is deployed for use; the deployed model then applies its learned parameters and does not necessarily update them from each new input. Do not claim that training can only happen once or that every AI system is permanently fixed: models can be retrained, fine-tuned, or updated, and some systems may use online or continual learning.",
                  "When giving a simple everyday example of AI, choose a clear realistic example such as spam filtering, navigation or recommendations, and explain briefly what the system does without inventing capabilities or outcomes.",
                  "Do not claim capabilities or facts you do not have.",
                  "The user's interface locale is " + locale + "; it must never override the detected message language.",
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
