import { AiServiceError } from "./ai-service.mjs";

const DEFAULT_MAX_BODY_BYTES = 32 * 1024;

function jsonResponse(status, payload, extraHeaders = {}) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
      ...extraHeaders
    }
  });
}

function errorResponse(status, code, message, retryable = false, requestId = null) {
  return jsonResponse(status, {
    request_id: requestId,
    status: "error",
    error: { code, message, retryable }
  });
}

async function readBoundedBody(request, maxBodyBytes) {
  if (!request.body) return "";
  const reader = request.body.getReader();
  const chunks = [];
  let total = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBodyBytes) {
        await reader.cancel();
        throw new AiServiceError("MESSAGE_TOO_LARGE", "The request body is too large.");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw new AiServiceError("INVALID_REQUEST", "The request body must be valid UTF-8.");
  }
}

/**
 * Creates a same-origin HTTP boundary around the provider-neutral AI service.
 * The hosting runtime must mount this handler at POST /api/ai/v1/chat.
 * No provider credentials, persistence, or logging are implemented here.
 */
export function createAiHttpHandler({ service, maxBodyBytes = DEFAULT_MAX_BODY_BYTES } = {}) {
  if (!service || typeof service.handleChat !== "function") {
    throw new TypeError("A service implementing handleChat(input, context) is required.");
  }
  if (!Number.isInteger(maxBodyBytes) || maxBodyBytes < 1024) {
    throw new TypeError("maxBodyBytes must be an integer of at least 1024.");
  }

  return async function handleAiRequest(request, context = {}) {
    if (!(request instanceof Request)) {
      throw new TypeError("A Fetch API Request is required.");
    }
    if (request.method !== "POST") {
      return errorResponse(405, "METHOD_NOT_ALLOWED", "استخدم إرسالًا من نوع POST.");
    }

    const origin = request.headers.get("origin");
    if (origin) {
      let requestOrigin;
      try {
        requestOrigin = new URL(request.url).origin;
      } catch {
        return errorResponse(400, "INVALID_REQUEST", "عنوان الطلب غير صالح.");
      }
      if (origin !== requestOrigin) {
        return errorResponse(403, "ORIGIN_NOT_ALLOWED", "مصدر الطلب غير مسموح.");
      }
    }

    const contentType = request.headers.get("content-type") ?? "";
    if (!/^application\/json(?:\s*;|\s*$)/i.test(contentType)) {
      return errorResponse(415, "UNSUPPORTED_MEDIA_TYPE", "أرسل الطلب بصيغة JSON.");
    }

    const declaredLength = Number(request.headers.get("content-length"));
    if (Number.isFinite(declaredLength) && declaredLength > maxBodyBytes) {
      return errorResponse(413, "MESSAGE_TOO_LARGE", "حجم الطلب أكبر من المسموح.");
    }

    let input;
    try {
      const raw = await readBoundedBody(request, maxBodyBytes);
      input = JSON.parse(raw);
    } catch (error) {
      if (error instanceof AiServiceError) {
        return errorResponse(
          error.code === "MESSAGE_TOO_LARGE" ? 413 : 400,
          error.code,
          error.message
        );
      }
      return errorResponse(400, "INVALID_REQUEST", "تعذر قراءة الطلب. راجع البيانات وأعد المحاولة.");
    }

    const requestId =
      input && typeof input.request_id === "string" ? input.request_id : null;

    try {
      const result = await service.handleChat(input, context);
      return jsonResponse(200, result);
    } catch (error) {
      if (error instanceof AiServiceError) {
        const statusByCode = {
          INVALID_REQUEST: 400,
          MESSAGE_TOO_LARGE: 413,
          RATE_LIMITED: 429,
          QUOTA_EXCEEDED: 429,
          BUDGET_PAUSED: 503,
          PROVIDER_TIMEOUT: 504,
          PROVIDER_UNAVAILABLE: 503
        };
        const messages = {
          RATE_LIMITED: "طلبات كثيرة في وقت قصير. حاول بعد قليل.",
          QUOTA_EXCEEDED: "وصلت إلى حد الاستخدام المجاني الحالي.",
          BUDGET_PAUSED: "الخدمة متوقفة مؤقتًا لحماية استمرارية الاستخدام المجاني.",
          PROVIDER_TIMEOUT: "تأخر الرد. حاول مرة أخرى.",
          PROVIDER_UNAVAILABLE: "الخدمة غير متاحة مؤقتًا. حاول لاحقًا."
        };
        return errorResponse(
          statusByCode[error.code] ?? 400,
          error.code,
          messages[error.code] ?? error.message,
          error.retryable,
          requestId
        );
      }
      return errorResponse(
        500,
        "INTERNAL_ERROR",
        "حدث خطأ غير متوقع. حاول مرة أخرى.",
        true,
        requestId
      );
    }
  };
}
