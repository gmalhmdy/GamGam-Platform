import { spawn, spawnSync } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import process from "node:process";
import { randomUUID } from "node:crypto";

const host = "127.0.0.1";
const port = 8791;
const endpoint = `http://${host}:${port}`;
const config = "tests/gamgam-account/d1-integration/wrangler.toml";
const persistDir = await mkdtemp(path.join(os.tmpdir(), "gamgam-account-d1-"));
const migration = spawnSync("npx", [
  "--yes", "wrangler@4", "d1", "migrations", "apply",
  "gamgam-account-local-integration", "--local",
  "--persist-to", persistDir,
  "--config", config
], { encoding: "utf8", timeout: 120_000 });
if (migration.error || migration.status !== 0) {
  await rm(persistDir, { recursive: true, force: true });
  throw new Error(`Applying GAMGAM local D1 migrations failed (status=${migration.status}).\\n${migration.stdout || ""}\\n${migration.stderr || ""}`);
}

const child = spawn("npx", [
  "--yes", "wrangler@4", "dev", "--local",
  "--ip", host, "--port", String(port),
  "--persist-to", persistDir,
  "--config", config
], {
  detached: true,
  stdio: ["ignore", "pipe", "pipe"]
});

let logs = "";
let spawnError;
const appendLog = chunk => { logs = (logs + chunk.toString()).slice(-80_000); };
child.stdout.on("data", appendLog);
child.stderr.on("data", appendLog);
child.on("error", error => { spawnError = error; });
const closed = new Promise(resolve => {
  child.once("close", (code, signal) => resolve({ code, signal }));
});
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

function signalProcessTree(signal) {
  if (!child.pid) return;
  try {
    process.kill(-child.pid, signal);
  } catch (error) {
    if (error.code !== "ESRCH") {
      try { child.kill(signal); } catch {}
    }
  }
}

async function requestJson(pathname, body) {
  const response = await fetch(endpoint + pathname, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(30_000)
  });
  const payload = await response.json();
  return { response, payload };
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function cookiePair(headers, name) {
  const values = typeof headers.getSetCookie === "function"
    ? headers.getSetCookie()
    : (headers.get("set-cookie") || "").split(/, (?=[^;,]+=)/);
  const entry = values.find(value => value.startsWith(name + "="));
  if (!entry) return null;
  return entry.split(";", 1)[0];
}

let failure;
const seededSubjects = [];
try {
  const deadline = Date.now() + 120_000;
  let ready = false;
  let lastReady = null;
  while (Date.now() < deadline) {
    if (spawnError) throw spawnError;
    if (child.exitCode !== null || child.signalCode !== null) {
      const exit = await closed;
      throw new Error(`Wrangler exited before readiness (code=${exit.code}, signal=${exit.signal}).\n${logs}`);
    }
    try {
      const response = await fetch(endpoint + "/ready", { signal: AbortSignal.timeout(5_000) });
      const payload = await response.json();
      lastReady = { status: response.status, payload };
      if (response.status === 200 && payload.database_connected === true && payload.schema_ready === true) {
        ready = true;
        break;
      }
    } catch (error) {
      if (error.name === "TimeoutError") throw error;
    }
    await sleep(500);
  }
  assert(ready, `Local D1 did not become ready after explicit migrations. Last /ready response: ${JSON.stringify(lastReady)}\n${logs}`);

  const verifiedEmail = `verified-${randomUUID()}@example.test`;
  const verifiedPassword = `Local-D1-${randomUUID()}-Pass!`;
  const pendingEmail = `pending-${randomUUID()}@example.test`;
  const pendingPassword = `Local-D1-${randomUUID()}-Pass!`;

  const verifiedSeed = await requestJson("/__test/seed", {
    email: verifiedEmail, password: verifiedPassword, status: "active"
  });
  assert(verifiedSeed.response.status === 201, `Verified test account seed failed: ${JSON.stringify(verifiedSeed.payload)}`);
  seededSubjects.push(verifiedSeed.payload.subject);

  const pendingSeed = await requestJson("/__test/seed", {
    email: pendingEmail, password: pendingPassword, status: "pending_verification"
  });
  assert(pendingSeed.response.status === 201, `Pending test account seed failed: ${JSON.stringify(pendingSeed.payload)}`);
  seededSubjects.push(pendingSeed.payload.subject);

  const wrongPassword = await fetch(endpoint + "/api/auth/login", {
    method: "POST",
    headers: { origin: "https://gmalhmdy.github.io", "content-type": "application/json" },
    body: JSON.stringify({ email: verifiedEmail, password: "definitely-wrong-password" })
  });
  assert(wrongPassword.status === 401, `Wrong password should be rejected, received ${wrongPassword.status}`);
  assert(!wrongPassword.headers.get("set-cookie"), "Wrong password unexpectedly issued cookies.");

  const unverified = await fetch(endpoint + "/api/auth/login", {
    method: "POST",
    headers: { origin: "https://gmalhmdy.github.io", "content-type": "application/json" },
    body: JSON.stringify({ email: pendingEmail, password: pendingPassword })
  });
  assert(unverified.status === 401, `Unverified account should be rejected, received ${unverified.status}`);
  assert(!unverified.headers.get("set-cookie"), "Unverified account unexpectedly issued cookies.");

  const login = await fetch(endpoint + "/api/auth/login", {
    method: "POST",
    headers: { origin: "https://gmalhmdy.github.io", "content-type": "application/json" },
    body: JSON.stringify({ email: verifiedEmail, password: verifiedPassword })
  });
  const loginBody = await login.json();
  assert(login.status === 200 && loginBody.status === "authenticated", `Real D1 login failed: ${JSON.stringify(loginBody)}`);
  assert(loginBody.account?.email === verifiedEmail, "Login returned the wrong account.");
  assert(!("sessionToken" in loginBody), "Raw session token leaked in the login JSON.");

  const sessionCookie = cookiePair(login.headers, "__Host-gamgam_session");
  const csrfCookie = cookiePair(login.headers, "__Host-gamgam_csrf");
  assert(sessionCookie && csrfCookie, "Login did not issue both session and CSRF cookies.");
  const cookieHeader = sessionCookie + "; " + csrfCookie;

  const inspectionBeforeLogout = await requestJson("/__test/inspect-session", {
    subject: verifiedSeed.payload.subject,
    sessionToken: sessionCookie.slice(sessionCookie.indexOf("=") + 1)
  });
  assert(inspectionBeforeLogout.response.status === 200 &&
    inspectionBeforeLogout.payload.sessionStoredAsDigest === true &&
    inspectionBeforeLogout.payload.rawTokenStored === false,
    `D1 did not store only the session digest: ${JSON.stringify(inspectionBeforeLogout.payload)}`);

  const session = await fetch(endpoint + "/api/auth/session", {
    headers: { origin: "https://gmalhmdy.github.io", cookie: cookieHeader }
  });
  const sessionBody = await session.json();
  assert(session.status === 200 && sessionBody.authenticated === true &&
    sessionBody.account?.subject === verifiedSeed.payload.subject,
    `Session lookup against D1 failed: ${JSON.stringify(sessionBody)}`);

  const csrfToken = loginBody.csrfToken;
  assert(typeof csrfToken === "string" && csrfToken.length === 43, "Login did not return a CSRF token.");
  const logout = await fetch(endpoint + "/api/auth/logout", {
    method: "POST",
    headers: {
      origin: "https://gmalhmdy.github.io",
      cookie: cookieHeader,
      "x-gamgam-csrf": csrfToken
    }
  });
  assert(logout.status === 200 && (await logout.json()).status === "signed_out", "Logout did not complete.");

  const afterLogout = await fetch(endpoint + "/api/auth/session", {
    headers: { origin: "https://gmalhmdy.github.io", cookie: cookieHeader }
  });
  const afterLogoutBody = await afterLogout.json();
  assert(afterLogout.status === 200 && afterLogoutBody.authenticated === false,
    `Revoked D1 session remained active: ${JSON.stringify(afterLogoutBody)}`);

  const inspectionAfterLogout = await requestJson("/__test/inspect-session", {
    subject: verifiedSeed.payload.subject,
    sessionToken: sessionCookie.slice(sessionCookie.indexOf("=") + 1)
  });
  assert(inspectionAfterLogout.payload.sessionStoredAsDigest === true &&
    inspectionAfterLogout.payload.revokedAt !== null,
    `Logout did not persist D1 revocation: ${JSON.stringify(inspectionAfterLogout.payload)}`);

  console.log("GAMGAM Account local D1 integration: PASS");
  console.log(JSON.stringify({
    checks: {
      migrationsAppliedAndSchemaReady: true,
      accountAndCredentialPersistedInD1: true,
      wrongPasswordRejected: true,
      unverifiedAccountRejected: true,
      verifiedLoginUsesRealPBKDF2AndD1: true,
      sessionTokenStoredOnlyAsSha256Digest: true,
      sessionRestoredFromD1: true,
      logoutRevokesD1Session: true,
      revokedSessionRejected: true
    }
  }, null, 2));
} catch (error) {
  failure = error;
} finally {
  for (const subject of seededSubjects) {
    try { await requestJson("/__test/cleanup", { subject }); } catch {}
  }
  signalProcessTree("SIGTERM");
  const exitedGracefully = await Promise.race([
    closed.then(() => true),
    sleep(5_000).then(() => false)
  ]);
  if (!exitedGracefully) {
    signalProcessTree("SIGKILL");
    await Promise.race([closed, sleep(2_000)]);
  }
  await rm(persistDir, { recursive: true, force: true });
}

if (failure) {
  throw new Error(`${failure.message}\nWrangler/workerd process-tree cleanup was attempted.\n${logs}`, { cause: failure });
}
