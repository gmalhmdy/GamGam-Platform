import { createD1AccountRepositories } from "../../../apps/gamgam-account/server/d1-account-repositories.mjs";
import { createAccountWorker } from "../../../apps/gamgam-account/server/worker.mjs";
import { hashPassword, PASSWORD_HASH_ALGORITHM } from "../../../apps/gamgam-account/server/password-hasher.mjs";

const ORIGIN = "https://gmalhmdy.github.io";
const accountWorker = createAccountWorker();

function json(status, value) {
  return new Response(JSON.stringify(value), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
  });
}

async function readJson(request) {
  try {
    const value = await request.json();
    return value && typeof value === "object" && !Array.isArray(value) ? value : null;
  } catch {
    return null;
  }
}

function base64url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

async function testRoute(request, env, url) {
  if (url.pathname === "/__test/seed" && request.method === "POST") {
    const body = await readJson(request);
    if (!body || typeof body.email !== "string" || typeof body.password !== "string" ||
        !["active", "pending_verification"].includes(body.status)) {
      return json(400, { error: "invalid_test_seed" });
    }
    const now = Math.floor(Date.now() / 1000);
    const subject = "test_" + crypto.randomUUID().replace(/-/g, "");
    const verifiedAt = body.status === "active" ? now : null;
    const repositories = createD1AccountRepositories(env.GAMGAM_ACCOUNT_DB);
    try {
      await repositories.accounts.createUniqueEmail({
        subject,
        email: body.email,
        emailVerifiedAt: verifiedAt,
        status: body.status,
        createdAt: now,
        updatedAt: now
      });
      const hash = await hashPassword(body.password);
      await repositories.credentials.create({
        subject,
        hash,
        algorithm: PASSWORD_HASH_ALGORITHM,
        now
      });
      return json(201, { subject, email: body.email });
    } catch (error) {
      await env.GAMGAM_ACCOUNT_DB.prepare("DELETE FROM gamgam_accounts WHERE subject = ?")
        .bind(subject).run();
      throw error;
    }
  }

  if (url.pathname === "/__test/inspect-session" && request.method === "POST") {
    const body = await readJson(request);
    if (!body || typeof body.subject !== "string" || typeof body.sessionToken !== "string") {
      return json(400, { error: "invalid_test_inspection" });
    }
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(body.sessionToken));
    const sessionHash = base64url(new Uint8Array(digest));
    const result = await env.GAMGAM_ACCOUNT_DB.prepare(
      "SELECT session_hash, revoked_at FROM gamgam_sessions WHERE subject = ?"
    ).bind(body.subject).all();
    const rows = result.results || [];
    const matching = rows.find(row => row.session_hash === sessionHash);
    return json(200, {
      sessionStoredAsDigest: Boolean(matching),
      rawTokenStored: rows.some(row => row.session_hash === body.sessionToken),
      revokedAt: matching?.revoked_at ?? null
    });
  }

  if (url.pathname === "/__test/cleanup" && request.method === "POST") {
    const body = await readJson(request);
    if (!body || typeof body.subject !== "string") return json(400, { error: "invalid_test_cleanup" });
    const result = await env.GAMGAM_ACCOUNT_DB.prepare(
      "DELETE FROM gamgam_accounts WHERE subject = ?"
    ).bind(body.subject).run();
    return json(200, { deleted: Number(result.meta?.changes || 0) });
  }

  return null;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/__test/")) {
      try {
        return await testRoute(request, env, url) || json(404, { error: "not_found" });
      } catch (error) {
        return json(500, { error: "test_harness_error", detail: String(error?.message || error) });
      }
    }

    return accountWorker.fetch(request, {
      ...env,
      GAMGAM_AUTH_ENABLED: "true",
      GAMGAM_AUTH_SCHEMA_READY: "true",
      GAMGAM_AUTH_FIRST_PARTY_ORIGIN_READY: "true",
      GAMGAM_WEB_ORIGIN: ORIGIN,
      GAMGAM_AUTH_RATE_LIMITER: {
        async limit() { return { success: true }; }
      }
    });
  }
};
