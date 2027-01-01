import test from "node:test";
import assert from "node:assert/strict";
import worker from "../../apps/gamgam-account/server/worker.mjs";

const REQUIRED = [
  "gamgam_accounts",
  "gamgam_credentials",
  "gamgam_sessions",
  "gamgam_action_tokens",
  "gamgam_authorization_codes"
];

function request(path, { method = "GET", origin } = {}) {
  const headers = origin ? { origin } : {};
  return new Request(`https://account.example${path}`, { method, headers });
}

function databaseWithTables(tableNames, shouldThrow = false) {
  return {
    prepare(sql) {
      assert.match(sql, /sqlite_master/);
      return {
        bind(...names) {
          assert.deepEqual(names, REQUIRED);
          return {
            async all() {
              if (shouldThrow) throw new Error("database unavailable");
              return { results: tableNames.map((name) => ({ name })) };
            }
          };
        }
      };
    }
  };
}

test("health endpoint reports that authentication remains disabled", async () => {
  const response = await worker.fetch(request("/health"), {});
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    service: "GAMGAM Account API",
    status: "deployed",
    authentication_enabled: false,
    billing_enabled: false
  });
});

test("readiness is true only when all five identity tables exist", async () => {
  const response = await worker.fetch(request("/ready"), {
    GAMGAM_ACCOUNT_DB: databaseWithTables(REQUIRED)
  });
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.database_connected, true);
  assert.equal(body.schema_ready, true);
  assert.equal(body.authentication_enabled, false);
});

test("readiness fails closed when the schema is incomplete", async () => {
  const response = await worker.fetch(request("/ready"), {
    GAMGAM_ACCOUNT_DB: databaseWithTables(REQUIRED.slice(0, 4))
  });
  assert.equal(response.status, 503);
  const body = await response.json();
  assert.equal(body.database_connected, true);
  assert.equal(body.schema_ready, false);
  assert.equal(body.authentication_enabled, false);
});

test("readiness fails closed when the D1 binding is absent or unavailable", async () => {
  const absent = await worker.fetch(request("/ready"), {});
  assert.equal(absent.status, 503);
  assert.equal((await absent.json()).database_connected, false);

  const unavailable = await worker.fetch(request("/ready"), {
    GAMGAM_ACCOUNT_DB: databaseWithTables([], true)
  });
  assert.equal(unavailable.status, 503);
  assert.equal((await unavailable.json()).schema_ready, false);
});

test("only the configured GAMGAM web origin receives CORS access", async () => {
  const allowed = await worker.fetch(request("/health", {
    origin: "https://gmalhmdy.github.io"
  }), {});
  assert.equal(allowed.headers.get("access-control-allow-origin"), "https://gmalhmdy.github.io");

  const blocked = await worker.fetch(request("/health", {
    origin: "https://attacker.example"
  }), {});
  assert.equal(blocked.status, 403);
  assert.equal(blocked.headers.get("access-control-allow-origin"), null);
});

test("no account authentication route is exposed by the readiness-only worker", async () => {
  const response = await worker.fetch(request("/api/account/register"), {});
  assert.equal(response.status, 404);
  assert.equal((await response.json()).code, "NOT_FOUND");
});


test("authentication routes stay disabled until database and distributed rate limiter are bound", async () => {
  const env = { GAMGAM_AUTH_ENABLED: "true" };
  const health = await worker.fetch(request("/health"), env);
  assert.equal((await health.json()).authentication_enabled, false);

  const login = await worker.fetch(request("/api/auth/login", {
    method: "POST",
    origin: "https://gmalhmdy.github.io"
  }), env);
  assert.equal(login.status, 503);
  assert.equal((await login.json()).code, "AUTHENTICATION_DISABLED");
});

test("auth preflight permits credentialed requests only from the configured web origin", async () => {
  const response = await worker.fetch(request("/api/auth/login", {
    method: "OPTIONS",
    origin: "https://gmalhmdy.github.io"
  }), {});
  assert.equal(response.status, 204);
  assert.equal(response.headers.get("access-control-allow-origin"), "https://gmalhmdy.github.io");
  assert.equal(response.headers.get("access-control-allow-credentials"), "true");
  assert.match(response.headers.get("access-control-allow-methods"), /POST/);
});

test("auth routes reject requests without an Origin header", async () => {
  const response = await worker.fetch(request("/api/auth/session"), {
    GAMGAM_AUTH_ENABLED: "true",
    GAMGAM_AUTH_SCHEMA_READY: "true",
    GAMGAM_AUTH_FIRST_PARTY_ORIGIN_READY: "true",
    GAMGAM_WEB_ORIGIN: "https://gamgam.com",
    GAMGAM_ACCOUNT_DB: databaseWithTables(REQUIRED),
    GAMGAM_AUTH_RATE_LIMITER: { async limit() { return { success: true }; } }
  });
  assert.equal(response.status, 403);
  assert.equal((await response.json()).code, "ORIGIN_REQUIRED");
});

test("auth routes reject an untrusted browser origin", async () => {
  const response = await worker.fetch(request("/api/auth/session", {
    origin: "https://attacker.example"
  }), {
    GAMGAM_AUTH_ENABLED: "true",
    GAMGAM_ACCOUNT_DB: databaseWithTables(REQUIRED),
    GAMGAM_AUTH_RATE_LIMITER: { async limit() { return { success: true }; } }
  });
  assert.equal(response.status, 403);
  assert.equal((await response.json()).code, "ORIGIN_NOT_ALLOWED");
});


test("authentication stays disabled until schema and first-party origin are explicitly approved", async () => {
  const env = {
    GAMGAM_AUTH_ENABLED: "true",
    GAMGAM_ACCOUNT_DB: databaseWithTables(REQUIRED),
    GAMGAM_AUTH_RATE_LIMITER: { async limit() { return { success: true }; } }
  };
  const health = await worker.fetch(request("/health"), env);
  assert.equal((await health.json()).authentication_enabled, false);
  const login = await worker.fetch(request("/api/auth/login", {
    method: "POST",
    origin: "https://gmalhmdy.github.io"
  }), env);
  assert.equal(login.status, 503);
  assert.equal((await login.json()).code, "AUTHENTICATION_DISABLED");
});


function enabledAuthEnv(rateLimit = async () => ({ success: true })) {
  return {
    GAMGAM_AUTH_ENABLED: "true",
    GAMGAM_AUTH_SCHEMA_READY: "true",
    GAMGAM_AUTH_FIRST_PARTY_ORIGIN_READY: "true",
    GAMGAM_WEB_ORIGIN: "https://gamgam.com",
    GAMGAM_ACCOUNT_DB: databaseWithTables(REQUIRED),
    GAMGAM_AUTH_RATE_LIMITER: { limit: rateLimit }
  };
}

function loginRequest({ contentType = "application/json", body = "{}" } = {}) {
  return new Request("https://account.example/api/auth/login", {
    method: "POST",
    headers: {
      origin: "https://gamgam.com",
      ...(contentType ? { "content-type": contentType } : {})
    },
    body
  });
}

test("authentication stays disabled when first-party readiness is asserted without an explicit valid HTTPS web origin", async () => {
  const base = {
    GAMGAM_AUTH_ENABLED: "true",
    GAMGAM_AUTH_SCHEMA_READY: "true",
    GAMGAM_AUTH_FIRST_PARTY_ORIGIN_READY: "true",
    GAMGAM_ACCOUNT_DB: databaseWithTables(REQUIRED),
    GAMGAM_AUTH_RATE_LIMITER: { async limit() { return { success: true }; } }
  };

  for (const GAMGAM_WEB_ORIGIN of [
    undefined,
    "http://gamgam.com",
    "https://gamgam.com/path",
    "not-a-url"
  ]) {
    const env = { ...base };
    if (GAMGAM_WEB_ORIGIN !== undefined) env.GAMGAM_WEB_ORIGIN = GAMGAM_WEB_ORIGIN;
    const health = await worker.fetch(request("/health"), env);
    assert.equal((await health.json()).authentication_enabled, false);
    const login = await worker.fetch(new Request("https://account.example/api/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: "person@example.com", password: "password" })
    }), env);
    assert.equal(login.status, 503);
    assert.equal((await login.json()).code, "AUTHENTICATION_DISABLED");
  }
});

test("login rejects non-JSON requests before accessing credentials", async () => {
  const response = await worker.fetch(loginRequest({
    contentType: "text/plain",
    body: "email=a@example.com"
  }), enabledAuthEnv());
  assert.equal(response.status, 415);
  assert.equal((await response.json()).code, "JSON_REQUIRED");
});

test("login rejects malformed and oversized JSON bodies", async () => {
  const malformed = await worker.fetch(loginRequest({ body: "{" }), enabledAuthEnv());
  assert.equal(malformed.status, 400);
  assert.equal((await malformed.json()).code, "INVALID_REQUEST");

  const oversized = await worker.fetch(loginRequest({
    body: JSON.stringify({ email: "a@example.com", password: "x".repeat(4100) })
  }), enabledAuthEnv());
  assert.equal(oversized.status, 400);
  assert.equal((await oversized.json()).code, "INVALID_REQUEST");
});

test("login fails closed when the distributed rate limiter denies a request", async () => {
  const response = await worker.fetch(loginRequest({
    body: JSON.stringify({ email: "person@example.com", password: "password" })
  }), enabledAuthEnv(async () => ({ success: false })));
  assert.equal(response.status, 429);
  assert.equal((await response.json()).code, "RATE_LIMITED");
});

test("login rate limits both the source IP and a hashed normalized account identifier", async () => {
  const keys = [];
  const env = enabledAuthEnv(async ({ key }) => {
    keys.push(key);
    return { success: !key.includes(":account:") };
  });
  const response = await worker.fetch(new Request("https://account.example/api/auth/login", {
    method: "POST",
    headers: {
      origin: "https://gamgam.com",
      "content-type": "application/json",
      "cf-connecting-ip": "203.0.113.10"
    },
    body: JSON.stringify({ email: " Person@Example.com ", password: "password" })
  }), env);

  assert.equal(response.status, 429);
  assert.equal(keys.length, 2);
  assert.equal(keys[0], "gamgam-account-login:ip:203.0.113.10");
  assert.match(keys[1], /^gamgam-account-login:account:[A-Za-z0-9_-]{43}$/);
  assert.equal(keys[1].includes("person@example.com"), false);
});

test("logout rejects a missing or mismatched CSRF cookie/header pair", async () => {
  const response = await worker.fetch(new Request("https://account.example/api/auth/logout", {
    method: "POST",
    headers: {
      origin: "https://gamgam.com",
      cookie: "__Host-gamgam_csrf=expected-token",
      "x-gamgam-csrf": "different-token"
    }
  }), enabledAuthEnv());
  assert.equal(response.status, 403);
  assert.equal((await response.json()).code, "CSRF_REJECTED");
});

test("authentication routes reject unsupported HTTP methods", async () => {
  const response = await worker.fetch(new Request("https://account.example/api/auth/session", {
    method: "POST",
    headers: { origin: "https://gamgam.com" }
  }), enabledAuthEnv());
  assert.equal(response.status, 405);
  assert.equal((await response.json()).code, "METHOD_NOT_ALLOWED");
});


test("login rate limiting uses the shared email normalizer and rejects invalid addresses before limiter calls", async () => {
  const keys = [];
  const env = enabledAuthEnv(async ({ key }) => {
    keys.push(key);
    return { success: true };
  });
  const invalid = await worker.fetch(loginRequest({
    body: JSON.stringify({ email: "not-an-email", password: "password" })
  }), env);
  assert.equal(invalid.status, 400);
  assert.equal((await invalid.json()).code, "INVALID_REQUEST");
  assert.equal(keys.length, 0);

  const valid = await worker.fetch(new Request("https://account.example/api/auth/login", {
    method: "POST",
    headers: {
      origin: "https://gamgam.com",
      "content-type": "application/json",
      "cf-connecting-ip": "203.0.113.11"
    },
    body: JSON.stringify({ email: "  PERSON@EXAMPLE.COM  ", password: "password" })
  }), env);
  assert.equal(valid.status, 400);
  assert.equal(keys.length, 2);
  assert.equal(keys[0], "gamgam-account-login:ip:203.0.113.11");
  assert.match(keys[1], /^gamgam-account-login:account:[A-Za-z0-9_-]{43}$/);
});
