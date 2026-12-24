import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { createServer as createHttpsServer } from "node:https";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createAccountWorker } from "../../../apps/gamgam-account/server/worker.mjs";
import { chromium } from "playwright";

const ACCOUNT = Object.freeze({
  subject: "acct_browser_test_01",
  email: "browser@example.com"
});
const PASSWORD = "browser-test-password";
const SESSION_TOKEN = "B".repeat(43);

async function listen(server) {
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  return server.address().port;
}

async function close(server) {
  await new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  });
}

function createWorkerHttpServer(worker, env) {
  return createServer(async (incoming, outgoing) => {
    try {
      const headers = new Headers();
      const forwardedHeaders = ["origin", "content-type", "cookie", "x-gamgam-csrf", "cf-connecting-ip"];
      for (const name of forwardedHeaders) {
        const value = incoming.headers[name];
        if (value !== undefined) headers.set(name, Array.isArray(value) ? value.join(", ") : value);
      }
      const chunks = [];
      for await (const chunk of incoming) chunks.push(chunk);
      const method = incoming.method || "GET";
      const body = method === "GET" || method === "HEAD" || method === "OPTIONS"
        ? undefined
        : Buffer.concat(chunks);
      const request = new Request("http://" + incoming.headers.host + incoming.url, {
        method,
        headers,
        body
      });
      const response = await worker.fetch(request, env);
      outgoing.statusCode = response.status;
      response.headers.forEach((value, name) => {
        if (name !== "set-cookie") outgoing.setHeader(name, value);
      });
      const cookies = response.headers.getSetCookie?.() || [];
      if (cookies.length) outgoing.setHeader("set-cookie", cookies);
      outgoing.end(Buffer.from(await response.arrayBuffer()));
    } catch {
      outgoing.statusCode = 500;
      outgoing.end("test server error");
    }
  });
}

test("Chromium preserves same-site account cookies across login, refresh and logout", { timeout: 60000 }, async (t) => {
  let active = false;
  const service = {
    async login(credentials) {
      if (credentials.email !== ACCOUNT.email || credentials.password !== PASSWORD) return null;
      active = true;
      return {
        sessionToken: SESSION_TOKEN,
        expiresAt: 2_000_000_000,
        account: ACCOUNT
      };
    },
    async authenticate(token) {
      return active && token === SESSION_TOKEN
        ? { ...ACCOUNT, sessionExpiresAt: 2_000_000_000 }
        : null;
    },
    async logout(token) {
      if (token !== SESSION_TOKEN || !active) return false;
      active = false;
      return true;
    }
  };

  const certificateDirectory = mkdtempSync(join(tmpdir(), "gamgam-browser-tls-"));
  const keyPath = join(certificateDirectory, "localhost.key");
  const certificatePath = join(certificateDirectory, "localhost.crt");
  execFileSync("openssl", [
    "req", "-x509", "-newkey", "rsa:2048", "-nodes",
    "-keyout", keyPath, "-out", certificatePath, "-days", "1",
    "-subj", "/CN=app.gamgam.localhost",
    "-addext", "subjectAltName=DNS:app.gamgam.localhost,DNS:account.gamgam.localhost"
  ]);
  const tlsOptions = { key: readFileSync(keyPath), cert: readFileSync(certificatePath) };
  const appServer = createHttpsServer(tlsOptions, (_request, response) => {
    response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    response.end("<!doctype html><title>GAMGAM browser auth test</title><main>GAMGAM</main>");
  });
  const appPort = await listen(appServer);
  const appOrigin = "https://app.gamgam.localhost:" + appPort;
  const env = {
    GAMGAM_AUTH_ENABLED: "true",
    GAMGAM_AUTH_SCHEMA_READY: "true",
    GAMGAM_AUTH_FIRST_PARTY_ORIGIN_READY: "true",
    GAMGAM_WEB_ORIGIN: appOrigin,
    GAMGAM_ACCOUNT_DB: { prepare() {} },
    GAMGAM_AUTH_RATE_LIMITER: { async limit() { return { success: true }; } }
  };
  const worker = createAccountWorker({ createAuthenticationService: () => service });
  const accountServer = createHttpsServer(tlsOptions, (incoming, outgoing) => {
    createWorkerHttpServer(worker, env).emit("request", incoming, outgoing);
  });
  const accountPort = await listen(accountServer);
  const accountOrigin = "https://account.gamgam.localhost:" + accountPort;

  let browser;
  t.after(async () => {
    if (browser) await browser.close();
    await close(accountServer);
    await close(appServer);
    rmSync(certificateDirectory, { recursive: true, force: true });
  });

  browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ ignoreHTTPSErrors: true });
  const page = await context.newPage();
  await page.goto(appOrigin);

  const login = await page.evaluate(async ({ accountOrigin, email, password }) => {
    const response = await fetch(accountOrigin + "/api/auth/login", {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email, password })
    });
    return { status: response.status, body: await response.json() };
  }, { accountOrigin, email: ACCOUNT.email, password: PASSWORD });

  assert.equal(login.status, 200);
  assert.equal(login.body.status, "authenticated");
  assert.match(login.body.csrfToken, /^[A-Za-z0-9_-]{43}$/);
  assert.equal("sessionToken" in login.body, false);

  const cookies = await context.cookies(accountOrigin);
  const sessionCookie = cookies.find((cookie) => cookie.name === "__Host-gamgam_session");
  const csrfCookie = cookies.find((cookie) => cookie.name === "__Host-gamgam_csrf");
  assert.ok(sessionCookie, "the browser must store the session cookie");
  assert.ok(csrfCookie, "the browser must store the CSRF cookie");
  assert.equal(sessionCookie.httpOnly, true);
  assert.equal(sessionCookie.secure, true);
  assert.equal(sessionCookie.sameSite, "Lax");
  assert.equal(csrfCookie.httpOnly, false);
  assert.equal(csrfCookie.sameSite, "Lax");

  const session = await page.evaluate(async (accountOrigin) => {
    const response = await fetch(accountOrigin + "/api/auth/session", {
      credentials: "include"
    });
    return { status: response.status, body: await response.json() };
  }, accountOrigin);
  assert.equal(session.status, 200);
  assert.equal(session.body.authenticated, true);
  assert.equal(session.body.account.email, ACCOUNT.email);
  assert.equal(session.body.csrfToken, login.body.csrfToken);

  const logout = await page.evaluate(async ({ accountOrigin, csrfToken }) => {
    const response = await fetch(accountOrigin + "/api/auth/logout", {
      method: "POST",
      credentials: "include",
      headers: { "x-gamgam-csrf": csrfToken }
    });
    return { status: response.status, body: await response.json() };
  }, { accountOrigin, csrfToken: session.body.csrfToken });
  assert.equal(logout.status, 200);
  assert.equal(logout.body.status, "signed_out");

  const afterLogout = await page.evaluate(async (accountOrigin) => {
    const response = await fetch(accountOrigin + "/api/auth/session", {
      credentials: "include"
    });
    return { status: response.status, body: await response.json() };
  }, accountOrigin);
  assert.equal(afterLogout.status, 200);
  assert.equal(afterLogout.body.authenticated, false);
  await context.close();
});
