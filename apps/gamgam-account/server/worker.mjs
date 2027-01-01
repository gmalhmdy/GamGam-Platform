import { createD1AccountRepositories } from "./d1-account-repositories.mjs";
import { createAccountAuthenticationService } from "./authentication-service.mjs";
import { normalizeAccountEmail } from "./account-record-store.mjs";
import { DUMMY_PASSWORD_HASH, verifyPassword } from "./password-hasher.mjs";
import { handleAccountBoundMailRequest } from "../../gamgam-mail/server/account-bound-mail-api.mjs";

const DEFAULT_ALLOWED_ORIGIN = "https://gmalhmdy.github.io";
const SESSION_COOKIE = "__Host-gamgam_session";
const CSRF_COOKIE = "__Host-gamgam_csrf";
const SESSION_TTL_SECONDS = 30 * 24 * 60 * 60;
const REQUIRED_TABLES = Object.freeze([
  "gamgam_accounts",
  "gamgam_credentials",
  "gamgam_sessions",
  "gamgam_action_tokens",
  "gamgam_authorization_codes"
]);

function json(status, payload, origin, allowedOrigin, extraHeaders = {}) {
  const { "set-cookie": setCookies, ...ordinaryHeaders } = extraHeaders;
  const headers = new Headers({
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
    "referrer-policy": "no-referrer",
    ...ordinaryHeaders
  });
  if (Array.isArray(setCookies)) {
    for (const value of setCookies) headers.append("set-cookie", value);
  } else if (typeof setCookies === "string") {
    headers.set("set-cookie", setCookies);
  }
  if (origin && origin === allowedOrigin) {
    headers.set("access-control-allow-origin", allowedOrigin);
    headers.set("access-control-allow-credentials", "true");
    headers.set("access-control-allow-methods", "GET, POST, OPTIONS");
    headers.set("access-control-allow-headers", "content-type, x-gamgam-csrf");
    headers.set("access-control-max-age", "600");
    headers.set("vary", "Origin");
  }
  return new Response(JSON.stringify(payload), { status, headers });
}

function parseCookies(header = "") {
  const values = new Map();
  for (const part of header.split(";")) {
    const index = part.indexOf("=");
    if (index <= 0) continue;
    const key = part.slice(0, index).trim();
    const value = part.slice(index + 1).trim();
    if (!values.has(key)) values.set(key, value);
  }
  return values;
}

function cookie(name, value, maxAge, httpOnly) {
  return `${name}=${value}; Path=/; Max-Age=${maxAge}; Secure; SameSite=Lax${httpOnly ? "; HttpOnly" : ""}`;
}

function createCsrfToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return base64url(bytes);
}

function equalSecret(left, right) {
  if (typeof left !== "string" || typeof right !== "string" || left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) {
    difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return difference === 0;
}

function authService(env) {
  if (!env.GAMGAM_ACCOUNT_DB || typeof env.GAMGAM_ACCOUNT_DB.prepare !== "function") {
    throw new Error("ACCOUNT_DATABASE_UNAVAILABLE");
  }
  return createAccountAuthenticationService({
    repositories: createD1AccountRepositories(env.GAMGAM_ACCOUNT_DB),
    verifyPassword,
    dummyPasswordHash: DUMMY_PASSWORD_HASH
  });
}

function allowedOrigin(env) {
  return typeof env.GAMGAM_WEB_ORIGIN === "string" && env.GAMGAM_WEB_ORIGIN.length > 0
    ? env.GAMGAM_WEB_ORIGIN
    : DEFAULT_ALLOWED_ORIGIN;
}

function hasExplicitWebOrigin(env) {
  if (typeof env.GAMGAM_WEB_ORIGIN !== "string" || env.GAMGAM_WEB_ORIGIN.length === 0) {
    return false;
  }
  try {
    const configured = new URL(env.GAMGAM_WEB_ORIGIN);
    return configured.protocol === "https:" &&
      configured.origin === env.GAMGAM_WEB_ORIGIN &&
      configured.username === "" &&
      configured.password === "";
  } catch {
    return false;
  }
}

function authEnabled(env) {
  return env.GAMGAM_AUTH_ENABLED === "true" &&
    env.GAMGAM_AUTH_SCHEMA_READY === "true" &&
    env.GAMGAM_AUTH_FIRST_PARTY_ORIGIN_READY === "true" &&
    hasExplicitWebOrigin(env) &&
    typeof env.GAMGAM_ACCOUNT_DB?.prepare === "function" &&
    typeof env.GAMGAM_AUTH_RATE_LIMITER?.limit === "function";
}

function hasExplicitHttpsOrigin(env) {
  if (typeof env.GAMGAM_WEB_ORIGIN !== "string" || !env.GAMGAM_WEB_ORIGIN) return false;
  try {
    const parsed = new URL(env.GAMGAM_WEB_ORIGIN);
    return parsed.protocol === "https:" &&
      parsed.origin === env.GAMGAM_WEB_ORIGIN &&
      !parsed.username && !parsed.password;
  } catch {
    return false;
  }
}

function mailApiEnabled(env, requestUrl) {
  if (env.GAMGAM_MAIL_ENABLED !== "true" ||
      env.GAMGAM_MAIL_SCHEMA_READY !== "true" ||
      !hasExplicitHttpsOrigin(env) ||
      !env.GAMGAM_ACCOUNT_ORIGIN ||
      typeof env.GAMGAM_MAIL_DB?.prepare !== "function") return false;
  try {
    const web = new URL(env.GAMGAM_WEB_ORIGIN);
    const account = new URL(env.GAMGAM_ACCOUNT_ORIGIN);
    const request = new URL(requestUrl);
    return account.protocol === "https:" &&
      account.origin === env.GAMGAM_ACCOUNT_ORIGIN &&
      account.hostname === "account." + web.hostname &&
      request.origin === account.origin;
  } catch {
    return false;
  }
}

function base64url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

async function limitedLogin(env, request, email) {
  const limiter = env.GAMGAM_AUTH_RATE_LIMITER;
  if (!limiter || typeof limiter.limit !== "function") return false;

  const address = request.headers.get("cf-connecting-ip") || "unknown";
  const normalizedEmail = normalizeAccountEmail(email);
  const emailDigest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(normalizedEmail)
  );
  const emailKey = base64url(new Uint8Array(emailDigest));

  const ipResult = await limiter.limit({
    key: "gamgam-account-login:ip:" + address
  });
  if (ipResult?.success !== true) return false;

  const accountResult = await limiter.limit({
    key: "gamgam-account-login:account:" + emailKey
  });
  return accountResult?.success === true;
}

async function readLoginBody(request) {
  const length = Number(request.headers.get("content-length") || 0);
  if (length > 4096) return null;
  const raw = await request.text();
  if (new TextEncoder().encode(raw).length > 4096) return null;
  try {
    const body = JSON.parse(raw);
    if (!body || typeof body !== "object" || Array.isArray(body) ||
        typeof body.email !== "string" || typeof body.password !== "string") return null;
    return { email: body.email, password: body.password };
  } catch {
    return null;
  }
}

export function createAccountWorker({ createAuthenticationService = authService } = {}) {
  return {
  async fetch(request, env = {}) {
    const url = new URL(request.url);
    const origin = request.headers.get("origin");
    const webOrigin = allowedOrigin(env);

    if (origin && origin !== webOrigin) {
      return json(403, { status: "error", code: "ORIGIN_NOT_ALLOWED" }, null, webOrigin);
    }

    if (request.method === "OPTIONS") {
      if (!origin) return json(403, { status: "error", code: "ORIGIN_REQUIRED" }, null, webOrigin);
      return new Response(null, {
        status: 204,
        headers: {
          "access-control-allow-origin": webOrigin,
          "access-control-allow-credentials": "true",
          "access-control-allow-methods": "GET, POST, OPTIONS",
          "access-control-allow-headers": "content-type, x-gamgam-csrf",
          "access-control-max-age": "600",
          vary: "Origin"
        }
      });
    }

    if (url.pathname === "/health" && request.method === "GET") {
      return json(200, {
        service: "GAMGAM Account API",
        status: "deployed",
        authentication_enabled: authEnabled(env),
        billing_enabled: false
      }, origin, webOrigin);
    }

    if (url.pathname === "/ready" && request.method === "GET") {
      const db = env.GAMGAM_ACCOUNT_DB;
      if (!db || typeof db.prepare !== "function") {
        return json(503, {
          service: "GAMGAM Account API",
          status: "not_ready",
          database_connected: false,
          schema_ready: false,
          authentication_enabled: authEnabled(env)
        }, origin, webOrigin);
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
          authentication_enabled: schemaReady && authEnabled(env)
        }, origin, webOrigin);
      } catch {
        return json(503, {
          service: "GAMGAM Account API",
          status: "not_ready",
          database_connected: false,
          schema_ready: false,
          authentication_enabled: authEnabled(env)
        }, origin, webOrigin);
      }
    }

    const authRoute = url.pathname.startsWith("/api/auth/");
    if (authRoute && !authEnabled(env)) {
      return json(503, { status: "disabled", code: "AUTHENTICATION_DISABLED" }, origin, webOrigin);
    }

    if (authRoute && !origin) {
      return json(403, { status: "error", code: "ORIGIN_REQUIRED" }, origin, webOrigin);
    }

    if (url.pathname === "/api/auth/login" && request.method === "POST") {
      if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
        return json(415, { status: "error", code: "JSON_REQUIRED" }, origin, webOrigin);
      }
      const credentials = await readLoginBody(request);
      if (!credentials) return json(400, { status: "error", code: "INVALID_REQUEST" }, origin, webOrigin);
      try {
        if (!await limitedLogin(env, request, credentials.email)) {
          return json(env.GAMGAM_AUTH_RATE_LIMITER ? 429 : 503, {
            status: "error",
            code: env.GAMGAM_AUTH_RATE_LIMITER ? "RATE_LIMITED" : "RATE_LIMITER_UNAVAILABLE"
          }, origin, webOrigin);
        }
        const result = await createAuthenticationService(env).login(credentials);
        if (!result) return json(401, {
          status: "error",
          code: "INVALID_CREDENTIALS",
          message: "تعذر تسجيل الدخول. راجع البيانات أو حالة توثيق البريد."
        }, origin, webOrigin);
        const csrf = createCsrfToken();
        return json(200, {
          status: "authenticated",
          account: result.account,
          expiresAt: result.expiresAt,
          csrfToken: csrf
        }, origin, webOrigin, {
          "set-cookie": [
            cookie(SESSION_COOKIE, result.sessionToken, SESSION_TTL_SECONDS, true),
            cookie(CSRF_COOKIE, csrf, SESSION_TTL_SECONDS, false)
          ]
        });
      } catch (error) {
        if (error instanceof TypeError) {
          return json(400, { status: "error", code: "INVALID_REQUEST" }, origin, webOrigin);
        }
        return json(503, { status: "error", code: "AUTHENTICATION_UNAVAILABLE" }, origin, webOrigin);
      }
    }

    if (url.pathname === "/api/auth/session" && request.method === "GET") {
      try {
        const cookies = parseCookies(request.headers.get("cookie") || "");
        const sessionToken = cookies.get(SESSION_COOKIE);
        if (!sessionToken) return json(200, { status: "anonymous", authenticated: false }, origin, webOrigin);
        const account = await createAuthenticationService(env).authenticate(sessionToken);
        if (!account) return json(200, { status: "anonymous", authenticated: false }, origin, webOrigin, {
          "set-cookie": [
            cookie(SESSION_COOKIE, "", 0, true),
            cookie(CSRF_COOKIE, "", 0, false)
          ]
        });
        const csrfToken = cookies.get(CSRF_COOKIE) || createCsrfToken();
        return json(200, {
          status: "authenticated",
          authenticated: true,
          account,
          csrfToken
        }, origin, webOrigin, {
          "set-cookie": cookies.has(CSRF_COOKIE)
            ? []
            : cookie(CSRF_COOKIE, csrfToken, SESSION_TTL_SECONDS, false)
        });
      } catch {
        return json(503, { status: "error", code: "AUTHENTICATION_UNAVAILABLE" }, origin, webOrigin);
      }
    }

    if (url.pathname === "/api/auth/logout" && request.method === "POST") {
      const cookies = parseCookies(request.headers.get("cookie") || "");
      const csrfCookie = cookies.get(CSRF_COOKIE);
      const csrfHeader = request.headers.get("x-gamgam-csrf");
      if (!csrfCookie || !equalSecret(csrfCookie, csrfHeader)) {
        return json(403, { status: "error", code: "CSRF_REJECTED" }, origin, webOrigin);
      }
      try {
        const sessionToken = cookies.get(SESSION_COOKIE);
        if (sessionToken) await createAuthenticationService(env).logout(sessionToken);
        return json(200, { status: "signed_out" }, origin, webOrigin, {
          "set-cookie": [
            cookie(SESSION_COOKIE, "", 0, true),
            cookie(CSRF_COOKIE, "", 0, false)
          ]
        });
      } catch {
        return json(503, { status: "error", code: "AUTHENTICATION_UNAVAILABLE" }, origin, webOrigin);
      }
    }

    if (url.pathname === "/api/mail" || url.pathname.startsWith("/api/mail/")) {
      if (!authEnabled(env)) {
        return json(503, { status: "disabled", code: "AUTHENTICATION_DISABLED" }, origin, webOrigin);
      }
      if (!mailApiEnabled(env, request.url)) {
        return json(503, { status: "disabled", code: "MAIL_API_NOT_READY" }, origin, webOrigin);
      }
      if (request.method !== "GET" && request.method !== "POST") {
        return json(405, { status: "error", code: "METHOD_NOT_ALLOWED" }, origin, webOrigin);
      }
      if (request.method === "POST") {
        const cookies = parseCookies(request.headers.get("cookie") || "");
        const csrfCookie = cookies.get(CSRF_COOKIE);
        const csrfHeader = request.headers.get("x-gamgam-csrf");
        if (!origin || origin !== webOrigin) {
          return json(403, { status: "error", code: "ORIGIN_REQUIRED" }, origin, webOrigin);
        }
        if (!csrfCookie || !equalSecret(csrfCookie, csrfHeader)) {
          return json(403, { status: "error", code: "CSRF_REJECTED" }, origin, webOrigin);
        }
      }
      try {
        const cookies = parseCookies(request.headers.get("cookie") || "");
        const sessionToken = cookies.get(SESSION_COOKIE);
        if (!sessionToken) {
          return json(401, { status: "error", code: "AUTHENTICATION_REQUIRED" }, origin, webOrigin);
        }
        const account = await createAuthenticationService(env).authenticate(sessionToken);
        if (!account) {
          return json(401, { status: "error", code: "AUTHENTICATION_REQUIRED" }, origin, webOrigin);
        }
        const mailResponse = await handleAccountBoundMailRequest(request, env, account);
        const headers = new Headers(mailResponse.headers);
        if (origin && origin === webOrigin) {
          headers.set("access-control-allow-origin", webOrigin);
          headers.set("access-control-allow-credentials", "true");
          headers.set("access-control-allow-methods", "GET, POST, OPTIONS");
          headers.set("access-control-allow-headers", "content-type, x-gamgam-csrf");
          headers.set("vary", "Origin");
        }
        return new Response(mailResponse.body, {
          status: mailResponse.status,
          statusText: mailResponse.statusText,
          headers
        });
      } catch {
        return json(503, { status: "error", code: "AUTHENTICATION_UNAVAILABLE" }, origin, webOrigin);
      }
    }

    if (request.method !== "GET") {
      return json(405, { status: "error", code: "METHOD_NOT_ALLOWED" }, origin, webOrigin);
    }
    return json(404, { status: "error", code: "NOT_FOUND" }, origin, webOrigin);
  }
  };
}

export default createAccountWorker();
