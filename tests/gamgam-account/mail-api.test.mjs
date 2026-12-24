import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFile } from "node:fs/promises";
import { createAccountWorker } from "../../apps/gamgam-account/server/worker.mjs";
import { createD1MailRepository } from "../../apps/gamgam-mail/server/d1-mail-repository.mjs";

const OWNER_A = "account_owner_alpha_001";
const OWNER_B = "account_owner_bravo_002";
const SESSION = "s".repeat(43);
const CSRF = "csrf-test-secret";

function d1Binding(database) {
  return {
    prepare(sql) {
      return {
        bind(...values) {
          return {
            async first() { return database.prepare(sql).get(...values) ?? null; },
            async all() { return { results: database.prepare(sql).all(...values) }; },
            async run() {
              const result = database.prepare(sql).run(...values);
              return { success: true, meta: { changes: Number(result.changes) } };
            }
          };
        }
      };
    }
  };
}

async function setup() {
  const database = new DatabaseSync(":memory:");
  database.exec("PRAGMA foreign_keys = ON;");
  database.exec(await readFile(
    new URL("../../apps/gamgam-mail/migrations/0001_mail_storage.sql", import.meta.url), "utf8"
  ));
  const mailDb = d1Binding(database);
  const repository = createD1MailRepository(mailDb);
  await repository.createMailbox({
    id: "mailbox_owner_alpha_001",
    ownerSubject: OWNER_A,
    address: "alpha@gamgam.com",
    status: "active",
    now: 1_800_000_000
  });
  const inbound = await repository.ingestInbound({
    mailboxAddress: "alpha@gamgam.com",
    providerMessageId: "provider-message-001",
    from: "sender@example.net",
    to: ["alpha@gamgam.com"],
    subject: "Private test message",
    textBody: "Private body",
    receivedAt: 1_800_000_001
  });
  const calls = [];
  const worker = createAccountWorker({
    createAuthenticationService: () => ({
      async authenticate(token) {
        calls.push(token);
        if (token !== SESSION) return null;
        return { subject: OWNER_A, email: "owner@example.test" };
      }
    })
  });
  const env = {
    GAMGAM_AUTH_ENABLED: "true",
    GAMGAM_AUTH_SCHEMA_READY: "true",
    GAMGAM_AUTH_FIRST_PARTY_ORIGIN_READY: "true",
    GAMGAM_WEB_ORIGIN: "https://gamgam.com",
    GAMGAM_ACCOUNT_ORIGIN: "https://account.gamgam.com",
    GAMGAM_ACCOUNT_DB: { prepare() {} },
    GAMGAM_AUTH_RATE_LIMITER: { async limit() { return { success: true }; } },
    GAMGAM_MAIL_ENABLED: "true",
    GAMGAM_MAIL_SCHEMA_READY: "true",
    GAMGAM_MAIL_DB: mailDb
  };
  return { database, worker, env, calls, messageId: inbound.message.id };
}

function request(path, { method = "GET", cookie = `__Host-gamgam_session=${SESSION}`, origin = "https://gamgam.com", body, csrf = false } = {}) {
  const headers = {};
  if (cookie) headers.cookie = cookie;
  if (origin) headers.origin = origin;
  if (body !== undefined) headers["content-type"] = "application/json";
  if (csrf) {
    headers.cookie = `__Host-gamgam_session=${SESSION}; __Host-gamgam_csrf=${CSRF}`;
    headers["x-gamgam-csrf"] = CSRF;
  }
  return new Request(`https://account.gamgam.com${path}`, {
    method,
    headers,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {})
  });
}

test("Mail API validates the host-only Account session and never returns its secret or owner subject", async () => {
  const state = await setup();
  try {
    const response = await state.worker.fetch(request("/api/mail/mailbox"), state.env);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("access-control-allow-origin"), "https://gamgam.com");
    const body = await response.json();
    assert.equal(body.mailbox.address, "alpha@gamgam.com");
    assert.equal("ownerSubject" in body.mailbox, false);
    assert.equal(JSON.stringify(body).includes(SESSION), false);
    assert.deepEqual(state.calls, [SESSION]);
  } finally {
    state.database.close();
  }
});

test("Mail API derives the owner from the validated session, not browser-supplied fields", async () => {
  const state = await setup();
  try {
    const response = await state.worker.fetch(request("/api/mail/messages"), state.env);
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.items.length, 1);
    assert.equal(body.items[0].subject, "Private test message");
    assert.equal("textBody" in body.items[0], false);
    assert.equal(JSON.stringify(body).includes(OWNER_A), false);
    assert.equal(JSON.stringify(body).includes(OWNER_B), false);
  } finally {
    state.database.close();
  }
});

test("Mail API requires an authenticated session and fails closed for invalid sessions", async () => {
  const state = await setup();
  try {
    const missing = await state.worker.fetch(request("/api/mail/mailbox", { cookie: "" }), state.env);
    assert.equal(missing.status, 401);
    const invalid = await state.worker.fetch(request("/api/mail/mailbox", {
      cookie: "__Host-gamgam_session=" + "x".repeat(43)
    }), state.env);
    assert.equal(invalid.status, 401);
    assert.equal(state.calls.length, 1);
  } finally {
    state.database.close();
  }
});

test("Mail API rejects state changes without the Account CSRF cookie and matching header", async () => {
  const state = await setup();
  try {
    const response = await state.worker.fetch(request(`/api/mail/messages/${state.messageId}/read`, {
      method: "POST",
      body: { unread: false }
    }), state.env);
    assert.equal(response.status, 403);
    assert.equal((await response.json()).code, "CSRF_REJECTED");
  } finally {
    state.database.close();
  }
});

test("Mail API changes read state only for the authenticated account", async () => {
  const state = await setup();
  try {
    const response = await state.worker.fetch(request(`/api/mail/messages/${state.messageId}/read`, {
      method: "POST",
      body: { unread: false, ownerSubject: OWNER_B },
      csrf: true
    }), state.env);
    assert.equal(response.status, 200);
    const detail = await state.worker.fetch(request(`/api/mail/messages/${state.messageId}`), state.env);
    assert.equal((await detail.json()).message.unread, false);
  } finally {
    state.database.close();
  }
});

test("Mail API remains unavailable until explicit same-site HTTPS Account routing and schema gates are ready", async () => {
  const state = await setup();
  try {
    const wrongHost = new Request("https://gamgam-account-api.workers.dev/api/mail/mailbox", {
      headers: {
        origin: "https://gamgam.com",
        cookie: `__Host-gamgam_session=${SESSION}`
      }
    });
    const response = await state.worker.fetch(wrongHost, state.env);
    assert.equal(response.status, 503);
    assert.equal((await response.json()).code, "MAIL_API_NOT_READY");

    const noSchema = await state.worker.fetch(request("/api/mail/mailbox"), {
      ...state.env,
      GAMGAM_MAIL_SCHEMA_READY: "false"
    });
    assert.equal(noSchema.status, 503);
  } finally {
    state.database.close();
  }
});

test("Mail API rejects non-first-party origins before reading a session", async () => {
  const state = await setup();
  try {
    const response = await state.worker.fetch(request("/api/mail/mailbox", {
      origin: "https://attacker.example"
    }), state.env);
    assert.equal(response.status, 403);
    assert.equal(state.calls.length, 0);
  } finally {
    state.database.close();
  }
});

test("Mail API rejects an oversized streaming JSON body without Content-Length before changing D1", async () => {
  const state = await setup();
  try {
    const body = JSON.stringify({ unread: false, padding: "x".repeat(4096) });
    const requestWithoutLength = new Request(
      `https://account.gamgam.com/api/mail/messages/${state.messageId}/read`,
      {
        method: "POST",
        headers: {
          origin: "https://gamgam.com",
          cookie: `__Host-gamgam_session=${SESSION}; __Host-gamgam_csrf=${CSRF}`,
          "x-gamgam-csrf": CSRF,
          "content-type": "application/json"
        },
        body
      }
    );
    assert.equal(requestWithoutLength.headers.has("content-length"), false);
    const response = await state.worker.fetch(requestWithoutLength, state.env);
    assert.equal(response.status, 400);
    assert.equal((await response.json()).code, "INVALID_REQUEST");
    const detail = await state.worker.fetch(
      request(`/api/mail/messages/${state.messageId}`), state.env
    );
    assert.equal((await detail.json()).message.unread, true);
  } finally {
    state.database.close();
  }
});

test("Mail API accepts a valid JSON request exactly at the byte limit", async () => {
  const state = await setup();
  try {
    const prefix = JSON.stringify({ unread: false });
    const body = prefix + " ".repeat(2048 - new TextEncoder().encode(prefix).byteLength);
    assert.equal(new TextEncoder().encode(body).byteLength, 2048);
    const exactRequest = new Request(
      `https://account.gamgam.com/api/mail/messages/${state.messageId}/read`,
      {
        method: "POST",
        headers: {
          origin: "https://gamgam.com",
          cookie: `__Host-gamgam_session=${SESSION}; __Host-gamgam_csrf=${CSRF}`,
          "x-gamgam-csrf": CSRF,
          "content-type": "application/json"
        },
        body
      }
    );
    const response = await state.worker.fetch(exactRequest, state.env);
    assert.equal(response.status, 200);
    const detail = await state.worker.fetch(
      request(`/api/mail/messages/${state.messageId}`), state.env
    );
    assert.equal((await detail.json()).message.unread, false);
  } finally {
    state.database.close();
  }
});
