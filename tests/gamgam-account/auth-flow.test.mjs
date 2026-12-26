import test from "node:test";
import assert from "node:assert/strict";
import { createAccountWorker } from "../../apps/gamgam-account/server/worker.mjs";

const ORIGIN = "https://gamgam.com";
const SESSION_TOKEN = "S".repeat(43);
const ACCOUNT = Object.freeze({
  subject: "acct_test_01",
  email: "verified@example.com"
});

function enabledEnv(createAuthenticationService) {
  return {
    GAMGAM_AUTH_ENABLED: "true",
    GAMGAM_AUTH_SCHEMA_READY: "true",
    GAMGAM_AUTH_FIRST_PARTY_ORIGIN_READY: "true",
    GAMGAM_WEB_ORIGIN: ORIGIN,
    GAMGAM_ACCOUNT_DB: { prepare() {} },
    GAMGAM_AUTH_RATE_LIMITER: { async limit() { return { success: true }; } },
    createAuthenticationService
  };
}

function cookieHeaders(response) {
  if (typeof response.headers.getSetCookie === "function") {
    return response.headers.getSetCookie();
  }
  const value = response.headers.get("set-cookie") || "";
  return value.split(/, (?=[^;,]+=)/);
}

test("HTTP login, session lookup and logout complete one authenticated lifecycle", async () => {
  let active = false;
  const calls = [];
  const createAuthenticationService = () => ({
    async login(credentials) {
      calls.push(["login", credentials.email]);
      if (credentials.email !== ACCOUNT.email || credentials.password !== "correct-password") return null;
      active = true;
      return {
        sessionToken: SESSION_TOKEN,
        expiresAt: 2_000_000_000,
        account: ACCOUNT
      };
    },
    async authenticate(token) {
      calls.push(["authenticate", token]);
      return active && token === SESSION_TOKEN
        ? { ...ACCOUNT, sessionExpiresAt: 2_000_000_000 }
        : null;
    },
    async logout(token) {
      calls.push(["logout", token]);
      if (token !== SESSION_TOKEN || !active) return false;
      active = false;
      return true;
    }
  });

  const app = createAccountWorker({ createAuthenticationService });
  const env = enabledEnv(createAuthenticationService);

  const login = await app.fetch(new Request("https://account.example/api/auth/login", {
    method: "POST",
    headers: {
      origin: ORIGIN,
      "content-type": "application/json"
    },
    body: JSON.stringify({ email: ACCOUNT.email, password: "correct-password" })
  }), env);

  assert.equal(login.status, 200);
  const loginBody = await login.json();
  assert.equal(loginBody.status, "authenticated");
  assert.deepEqual(loginBody.account, ACCOUNT);
  assert.equal("sessionToken" in loginBody, false);
  assert.match(loginBody.csrfToken, /^[A-Za-z0-9_-]{43}$/);

  const issuedCookies = cookieHeaders(login);
  assert.equal(issuedCookies.length, 2);
  const sessionCookie = issuedCookies.find((value) => value.startsWith("__Host-gamgam_session="));
  const csrfCookie = issuedCookies.find((value) => value.startsWith("__Host-gamgam_csrf="));
  assert.ok(sessionCookie);
  assert.ok(csrfCookie);
  assert.match(sessionCookie, /; Secure(?:;|$)/);
  assert.match(sessionCookie, /; HttpOnly(?:;|$)/);
  assert.match(sessionCookie, /; SameSite=Lax(?:;|$)/);
  assert.match(csrfCookie, /; Secure(?:;|$)/);
  assert.doesNotMatch(csrfCookie, /; HttpOnly(?:;|$)/);

  const csrf = csrfCookie.match(/^__Host-gamgam_csrf=([^;]+)/)?.[1];
  assert.ok(csrf);
  const browserCookies = `__Host-gamgam_session=${SESSION_TOKEN}; __Host-gamgam_csrf=${csrf}`;

  const session = await app.fetch(new Request("https://account.example/api/auth/session", {
    headers: { origin: ORIGIN, cookie: browserCookies }
  }), env);
  assert.equal(session.status, 200);
  const sessionBody = await session.json();
  assert.deepEqual(sessionBody, {
    status: "authenticated",
    authenticated: true,
    account: { ...ACCOUNT, sessionExpiresAt: 2_000_000_000 },
    csrfToken: loginBody.csrfToken
  });

  const logout = await app.fetch(new Request("https://account.example/api/auth/logout", {
    method: "POST",
    headers: {
      origin: ORIGIN,
      cookie: browserCookies,
      "x-gamgam-csrf": csrf
    }
  }), env);
  assert.equal(logout.status, 200);
  assert.deepEqual(await logout.json(), { status: "signed_out" });
  const clearedCookies = cookieHeaders(logout);
  assert.equal(clearedCookies.length, 2);
  assert.ok(clearedCookies.every((value) => /; Max-Age=0(?:;|$)/.test(value)));

  const afterLogout = await app.fetch(new Request("https://account.example/api/auth/session", {
    headers: { origin: ORIGIN, cookie: browserCookies }
  }), env);
  assert.equal(afterLogout.status, 200);
  assert.deepEqual(await afterLogout.json(), {
    status: "anonymous",
    authenticated: false
  });
  assert.deepEqual(calls.map(([name]) => name), ["login", "authenticate", "logout", "authenticate"]);
});

test("invalid credentials never issue session or CSRF cookies", async () => {
  const createAuthenticationService = () => ({
    async login() { return null; },
    async authenticate() { return null; },
    async logout() { return false; }
  });
  const app = createAccountWorker({ createAuthenticationService });
  const response = await app.fetch(new Request("https://account.example/api/auth/login", {
    method: "POST",
    headers: { origin: ORIGIN, "content-type": "application/json" },
    body: JSON.stringify({ email: "unverified@example.com", password: "wrong" })
  }), enabledEnv(createAuthenticationService));

  assert.equal(response.status, 401);
  assert.equal((await response.json()).code, "INVALID_CREDENTIALS");
  assert.equal(cookieHeaders(response).length, 0);
});
