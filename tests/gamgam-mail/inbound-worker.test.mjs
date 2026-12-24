import test from "node:test";
import assert from "node:assert/strict";
import { webcrypto } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { readFile } from "node:fs/promises";
import { createD1MailRepository } from "../../apps/gamgam-mail/server/d1-mail-repository.mjs";
import { createInboundEmailHandler } from "../../apps/gamgam-mail/inbound-worker/handler.mjs";

const OWNER = "account_owner_alpha_001";
const NOW = 1_800_000_000;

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

async function setup({ mailbox = true, parsed = {} } = {}) {
  const database = new DatabaseSync(":memory:");
  database.exec("PRAGMA foreign_keys = ON;");
  database.exec(await readFile(
    new URL("../../apps/gamgam-mail/migrations/0001_mail_storage.sql", import.meta.url), "utf8"
  ));
  const binding = d1Binding(database);
  const repository = createD1MailRepository(binding);
  if (mailbox) {
    await repository.createMailbox({
      id: "mailbox_owner_alpha_001",
      ownerSubject: OWNER,
      address: "alpha@gamgam.com",
      status: "active",
      now: NOW
    });
  }
  const parseCalls = [];
  const handler = createInboundEmailHandler({
    parseEmail: async (raw) => {
      parseCalls.push(raw.byteLength);
      return {
        headers: [{ key: "authentication-results", value: "mx.cloudflare.net; spf=pass; dkim=pass; dmarc=pass header.from=example.net" }],
        from: { address: "sender@example.net" },
        to: [{ address: "alpha@gamgam.com" }],
        subject: "Incoming test",
        messageId: "<message-001@example.net>",
        date: "2026-12-24T17:00:00.000Z",
        text: "Plain text body",
        html: "<p>Unsafe HTML is not stored</p>",
        attachments: [],
        ...parsed
      };
    },
    cryptoProvider: webcrypto,
    now: () => NOW
  });
  const env = {
    GAMGAM_MAIL_INBOUND_ENABLED: "true",
    GAMGAM_MAIL_SCHEMA_READY: "true",
    GAMGAM_MAIL_DOMAIN: "gamgam.com",
    GAMGAM_MAIL_DB: binding
  };
  return { database, repository, handler, env, parseCalls };
}

function event({ to = "alpha@gamgam.com", from = "sender@example.net", rawSize, raw = "From: sender@example.net\r\n\r\nHello" } = {}) {
  const bytes = new TextEncoder().encode(raw);
  const state = { rejected: null };
  return {
    message: {
      to,
      from,
      rawSize: rawSize ?? bytes.byteLength,
      raw: new ReadableStream({
        start(controller) {
          controller.enqueue(bytes);
          controller.close();
        }
      }),
      setReject(reason) { state.rejected = reason; }
    },
    state
  };
}

test("Cloudflare Email Worker stores only bounded plain text after first-header DMARC verification", async () => {
  const state = await setup();
  try {
    const input = event();
    const result = await state.handler(input.message, state.env);
    assert.deepEqual(result, { accepted: true, duplicate: false });
    assert.equal(input.state.rejected, null);
    assert.deepEqual(state.parseCalls, [new TextEncoder().encode("From: sender@example.net\r\n\r\nHello").byteLength]);
    const listed = await state.repository.listMessages({ ownerSubject: OWNER });
    assert.equal(listed.items.length, 1);
    const detail = await state.repository.getMessage({ ownerSubject: OWNER, messageId: listed.items[0].id });
    assert.equal(detail.textBody, "Plain text body");
    assert.equal(detail.subject, "Incoming test");
    assert.equal(detail.from, "sender@example.net");
  } finally {
    state.database.close();
  }
});

test("only the first Authentication-Results header is trusted", async () => {
  const state = await setup({
    parsed: {
      headers: [
        { key: "authentication-results", value: "attacker.example; dmarc=pass" },
        { key: "authentication-results", value: "mx.cloudflare.net; dmarc=pass" }
      ]
    }
  });
  try {
    const input = event();
    const result = await state.handler(input.message, state.env);
    assert.equal(result.rejected, true);
    assert.match(input.state.rejected, /DMARC/);
    assert.equal((await state.repository.listMessages({ ownerSubject: OWNER })).items.length, 0);
  } finally {
    state.database.close();
  }
});

test("DMARC failure, attachments, and HTML-only messages are not stored as unsafe content", async () => {
  const failedAuth = await setup({ parsed: {
    headers: [{ key: "authentication-results", value: "mx.cloudflare.net; spf=pass; dmarc=fail" }]
  } });
  const attachment = await setup({ parsed: {
    attachments: [{ filename: "file.pdf", content: new ArrayBuffer(8) }]
  } });
  const htmlOnly = await setup({ parsed: { text: undefined, html: "<script>alert(1)</script>" } });
  try {
    const a = event();
    assert.equal((await failedAuth.handler(a.message, failedAuth.env)).rejected, true);
    assert.match(a.state.rejected, /DMARC/);

    const b = event();
    assert.equal((await attachment.handler(b.message, attachment.env)).rejected, true);
    assert.match(b.state.rejected, /attachments/);

    const c = event();
    const result = await htmlOnly.handler(c.message, htmlOnly.env);
    assert.equal(result.accepted, true);
    const listed = await htmlOnly.repository.listMessages({ ownerSubject: OWNER });
    const detail = await htmlOnly.repository.getMessage({ ownerSubject: OWNER, messageId: listed.items[0].id });
    assert.equal(detail.textBody, "");
    assert.equal(detail.textBody.includes("script"), false);
  } finally {
    failedAuth.database.close();
    attachment.database.close();
    htmlOnly.database.close();
  }
});

test("oversized messages and unknown recipients are rejected before storage", async () => {
  const state = await setup();
  try {
    const oversized = event({ rawSize: 1024 * 1024 + 1 });
    assert.equal((await state.handler(oversized.message, state.env)).rejected, true);
    assert.match(oversized.state.rejected, /size limit/);
    assert.equal(state.parseCalls.length, 0);

    const unknown = event({ to: "missing@gamgam.com" });
    assert.equal((await state.handler(unknown.message, state.env)).rejected, true);
    assert.match(unknown.state.rejected, /Unknown/);
    assert.equal(state.parseCalls.length, 0);
  } finally {
    state.database.close();
  }
});

test("provider message retries are idempotent when Message-ID and stable envelope fields match", async () => {
  const state = await setup();
  try {
    const first = event();
    const retry = event();
    assert.equal((await state.handler(first.message, state.env)).duplicate, false);
    assert.equal((await state.handler(retry.message, state.env)).duplicate, true);
    assert.equal((await state.repository.listMessages({ ownerSubject: OWNER })).items.length, 1);
  } finally {
    state.database.close();
  }
});

test("messages without Message-ID are not incorrectly deduplicated", async () => {
  const state = await setup({ parsed: { messageId: undefined } });
  try {
    const first = event();
    const second = event();
    assert.equal((await state.handler(first.message, state.env)).duplicate, false);
    assert.equal((await state.handler(second.message, state.env)).duplicate, false);
    assert.equal((await state.repository.listMessages({ ownerSubject: OWNER })).items.length, 2);
  } finally {
    state.database.close();
  }
});

test("null SMTP reverse-path senders are preserved without inventing an address", async () => {
  const state = await setup();
  try {
    const input = event({ from: "" });
    const result = await state.handler(input.message, state.env);
    assert.equal(result.accepted, true);
    const listed = await state.repository.listMessages({ ownerSubject: OWNER });
    const detail = await state.repository.getMessage({ ownerSubject: OWNER, messageId: listed.items[0].id });
    assert.equal(detail.from, "");
  } finally {
    state.database.close();
  }
});

test("inbound processing remains disabled unless all explicit flags and the D1 binding exist", async () => {
  const state = await setup();
  try {
    const input = event();
    const result = await state.handler(input.message, {
      ...state.env,
      GAMGAM_MAIL_INBOUND_ENABLED: "false"
    });
    assert.equal(result.rejected, true);
    assert.match(input.state.rejected, /not configured/);
    assert.equal(state.parseCalls.length, 0);
  } finally {
    state.database.close();
  }
});
