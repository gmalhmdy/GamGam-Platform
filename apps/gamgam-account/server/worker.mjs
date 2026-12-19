const ALLOWED_ORIGIN = "https://gmalhmdy.github.io";
const REQUIRED_TABLES = Object.freeze([
  "gamgam_accounts",
  "gamgam_credentials",
  "gamgam_sessions",
  "gamgam_action_tokens",
  "gamgam_authorization_codes"
]);

function json(status, payload, origin) {
  const headers = {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
    "referrer-policy": "no-referrer"
  };
  if (origin === ALLOWED_ORIGIN) {
    headers["access-control-allow-origin"] = ALLOWED_ORIGIN;
    headers["access-control-allow-methods"] = "GET, OPTIONS";
    headers["access-control-allow-headers"] = "content-type";
    headers["access-control-max-age"] = "600";
    headers.vary = "Origin";
  }
  return new Response(JSON.stringify(payload), { status, headers });
}

export default {
  async fetch(request, env = {}) {
    const url = new URL(request.url);
    const origin = request.headers.get("origin");

    if (origin && origin !== ALLOWED_ORIGIN) {
      return json(403, {
        service: "GAMGAM Account API",
        status: "error",
        code: "ORIGIN_NOT_ALLOWED"
      });
    }

    if (request.method === "OPTIONS") {
      if (!origin) return json(403, { status: "error", code: "ORIGIN_REQUIRED" });
      return new Response(null, {
        status: 204,
        headers: {
          "access-control-allow-origin": ALLOWED_ORIGIN,
          "access-control-allow-methods": "GET, OPTIONS",
          "access-control-allow-headers": "content-type",
          "access-control-max-age": "600",
          vary: "Origin"
        }
      });
    }

    if (request.method !== "GET") {
      return json(405, { status: "error", code: "METHOD_NOT_ALLOWED" }, origin);
    }

    if (url.pathname === "/health") {
      return json(200, {
        service: "GAMGAM Account API",
        status: "deployed",
        authentication_enabled: false,
        billing_enabled: false
      }, origin);
    }

    if (url.pathname === "/ready") {
      const db = env.GAMGAM_ACCOUNT_DB;
      if (!db || typeof db.prepare !== "function") {
        return json(503, {
          service: "GAMGAM Account API",
          status: "not_ready",
          database_connected: false,
          schema_ready: false,
          authentication_enabled: false
        }, origin);
      }

      try {
        const placeholders = REQUIRED_TABLES.map(() => "?").join(", ");
        const result = await db.prepare(
          `SELECT name FROM sqlite_master WHERE type = 'table' AND name IN (${placeholders})`
        ).bind(...REQUIRED_TABLES).all();
        const found = new Set((result?.results || []).map((row) => row.name));
        const schemaReady = REQUIRED_TABLES.every((name) => found.has(name));
        return json(schemaReady ? 200 : 503, {
          service: "GAMGAM Account API",
          status: schemaReady ? "ready" : "not_ready",
          database_connected: true,
          schema_ready: schemaReady,
          authentication_enabled: false
        }, origin);
      } catch {
        return json(503, {
          service: "GAMGAM Account API",
          status: "not_ready",
          database_connected: false,
          schema_ready: false,
          authentication_enabled: false
        }, origin);
      }
    }

    return json(404, { status: "error", code: "NOT_FOUND" }, origin);
  }
};
