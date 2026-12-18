const ALLOWED_TASKS = new Set(["chat", "explain", "write", "organize"]);

export class AiServiceError extends Error {
  constructor(code, message, { retryable = false } = {}) {
    super(message);
    this.name = "AiServiceError";
    this.code = code;
    this.retryable = retryable;
  }
}

function validateRequest(input, maxMessageChars) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new AiServiceError("INVALID_REQUEST", "A request object is required.");
  }

  const { request_id: requestId, message, task = "chat", locale = "ar-EG" } = input;

  if (typeof requestId !== "string" || requestId.length < 8 || requestId.length > 100) {
    throw new AiServiceError("INVALID_REQUEST", "A valid request_id is required.");
  }
  if (typeof message !== "string" || !message.trim()) {
    throw new AiServiceError("INVALID_REQUEST", "A non-empty message is required.");
  }
  if (message.length > maxMessageChars) {
    throw new AiServiceError("MESSAGE_TOO_LARGE", "The message exceeds the allowed size.");
  }
  if (!ALLOWED_TASKS.has(task)) {
    throw new AiServiceError("INVALID_REQUEST", "The requested task is not supported in v1.");
  }
  if (typeof locale !== "string" || locale.length > 20) {
    throw new AiServiceError("INVALID_REQUEST", "The locale is invalid.");
  }

  return {
    requestId,
    message: message.trim(),
    task,
    locale
  };
}

/**
 * Provider-neutral application service.
 *
 * The provider is injected by the server composition root. This module does
 * not know provider credentials, network URLs, persistence, or logging.
 */
export function createAiService({
  provider,
  usageGuard = async () => {},
  maxMessageChars = 6000,
  maxOutputTokens = 1200,
  timeoutMs = 30000
} = {}) {
  if (!provider || typeof provider.generate !== "function") {
    throw new TypeError("A provider adapter implementing generate(input) is required.");
  }
  if (typeof usageGuard !== "function") {
    throw new TypeError("usageGuard must be a function.");
  }

  return {
    async handleChat(input, context = {}) {
      const request = validateRequest(input, maxMessageChars);

      // The guard can enforce authentication, rate limits, quotas and budget
      // before any paid provider request is made. It must not persist content.
      await usageGuard({
        requestId: request.requestId,
        actorId: context.actorId ?? null,
        task: request.task,
        messageLength: request.message.length
      });

      let result;
      try {
        result = await provider.generate({
          message: request.message,
          locale: request.locale,
          task: request.task,
          maxOutputTokens,
          timeoutMs
        });
      } catch {
        throw new AiServiceError(
          "PROVIDER_UNAVAILABLE",
          "The AI provider could not complete the request.",
          { retryable: true }
        );
      }

      if (!result || typeof result.text !== "string" || !result.text.trim()) {
        throw new AiServiceError(
          "PROVIDER_UNAVAILABLE",
          "The AI provider returned an unusable response.",
          { retryable: true }
        );
      }

      // Deliberately return only the normalized answer. Provider diagnostics
      // and token metadata stay server-side and must be handled without logs
      // containing user content.
      return {
        request_id: request.requestId,
        status: "completed",
        answer: result.text.trim(),
        provider_status: "available"
      };
    }
  };
}
