import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFile } from "node:fs/promises";
import { createD1MailRepository } from "../../apps/gamgam-mail/server/d1-mail-repository.mjs";

function createD1TestBinding(database) {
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
  let sequence = 0;
  const repository = createD1MailRepository(createD1TestBinding(database), {
    createId: () => "message_test_" + String(++sequence).padStart(4, "0")
  });
  return { database, repository };
}

const ownerA = "account_owner_alpha_001";
const ownerB = "account_owner_bravo_002";
const now = 1_800_000_000;

test("D1 mail repository stores mailboxes and inbound messages with idempotent provider retries", async () => {
  const { database, repository } = await setup();
  try {
    const mailbox = await repository.createMailbox({
      id: "mailbox_owner_alpha_001", ownerSubject: ownerA,
      address: "Alpha@GAMGAM.com", status: "active", now
    });
    assert.equal(mailbox.address, "alpha@gamgam.com");
    assert.equal(mailbox.ownerSubject, ownerA);

    const input = {
      mailboxAddress: "alpha@gamgam.com",
      providerMessageId: "<provider-001@example.net>",
      from: "Sender@Example.net",
      to: ["alpha@gamgam.com"],
      subject: "رسالة واردة",
      textBody: "محتوى الرسالة الواردة",
      receivedAt: now + 10
    };
    const first = await repository.ingestInbound(input);
    assert.equal(first.duplicate, false);
    assert.equal(first.message.folder, "inbox");
    assert.equal(first.message.unread, true);
    assert.equal("textBody" in first.message, false);

    const retry = await repository.ingestInbound(input);
    assert.equal(retry.duplicate, true);
    assert.equal(retry.message.id, first.message.id);
    assert.equal(database.prepare("SELECT count(*) AS count FROM gamgam_mail_messages").get().count, 1);
  } finally {
    database.close();
  }
});

test("mailbox and message reads are strictly owner-scoped", async () => {
  const { database, repository } = await setup();
  try {
    const mailbox = await repository.createMailbox({
      id: "mailbox_owner_alpha_001", ownerSubject: ownerA,
      address: "alpha@gamgam.com", status: "active", now
    });
    const inbound = await repository.ingestInbound({
      mailboxAddress: mailbox.address, providerMessageId: "provider-002",
      from: "sender@example.net", to: [mailbox.address],
      subject: "Private subject", textBody: "Private body", receivedAt: now + 1
    });
    const messageId = inbound.message.id;

    assert.equal((await repository.findMailboxForOwner(ownerA)).id, mailbox.id);
    assert.equal(await repository.findMailboxForOwner(ownerB), null);
    assert.equal((await repository.getMessage({ ownerSubject: ownerA, messageId })).textBody, "Private body");
    assert.equal(await repository.getMessage({ ownerSubject: ownerB, messageId }), null);
    assert.equal((await repository.listMessages({ ownerSubject: ownerA })).items.length, 1);
    assert.equal((await repository.listMessages({ ownerSubject: ownerB })).items.length, 0);
    assert.equal((await repository.listMessages({ ownerSubject: ownerA, search: "PRIVATE" })).items.length, 1);
    assert.equal((await repository.listMessages({ ownerSubject: ownerA, search: "%" })).items.length, 0);
  } finally {
    database.close();
  }
});

test("read state and folder moves require the owning account", async () => {
  const { database, repository } = await setup();
  try {
    const mailbox = await repository.createMailbox({
      id: "mailbox_owner_alpha_001", ownerSubject: ownerA,
      address: "alpha@gamgam.com", status: "active", now
    });
    const { message } = await repository.ingestInbound({
      mailboxAddress: mailbox.address, providerMessageId: "provider-003",
      from: "sender@example.net", to: [mailbox.address],
      subject: "State changes", textBody: "Body", receivedAt: now + 2
    });
    assert.equal(await repository.setRead({ ownerSubject: ownerB, messageId: message.id, unread: false }), false);
    assert.equal(await repository.moveMessage({ ownerSubject: ownerB, messageId: message.id, folder: "trash" }), false);
    assert.equal(await repository.setRead({ ownerSubject: ownerA, messageId: message.id, unread: false }), true);
    assert.equal((await repository.getMessage({ ownerSubject: ownerA, messageId: message.id })).unread, false);
    assert.equal(await repository.moveMessage({ ownerSubject: ownerA, messageId: message.id, folder: "spam" }), true);
    assert.equal((await repository.listMessages({ ownerSubject: ownerA, folder: "inbox" })).items.length, 0);
    assert.equal((await repository.listMessages({ ownerSubject: ownerA, folder: "spam" })).items.length, 1);
  } finally {
    database.close();
  }
});

test("inactive mailboxes reject inbound storage and invalid limits or folders fail closed", async () => {
  const { database, repository } = await setup();
  try {
    await repository.createMailbox({
      id: "mailbox_owner_alpha_001", ownerSubject: ownerA,
      address: "pending@gamgam.com", status: "provisioning", now
    });
    assert.equal(await repository.ingestInbound({
      mailboxAddress: "pending@gamgam.com", providerMessageId: "provider-004",
      from: "sender@example.net", to: ["pending@gamgam.com"],
      subject: "Not accepted", textBody: "Body", receivedAt: now + 3
    }), null);
    await assert.rejects(repository.listMessages({ ownerSubject: ownerA, limit: 51 }), RangeError);
    await assert.rejects(repository.listMessages({ ownerSubject: ownerA, folder: "archive" }), TypeError);
    await assert.rejects(repository.ingestInbound({
      mailboxAddress: "pending@gamgam.com", providerMessageId: "provider-005",
      from: "sender@example.net", to: [], subject: "x", textBody: "x".repeat(100001),
      receivedAt: now + 4
    }), TypeError);
  } finally {
    database.close();
  }
});

test("database uniqueness prevents duplicate mailbox ownership and addresses", async () => {
  const { database, repository } = await setup();
  try {
    await repository.createMailbox({
      id: "mailbox_owner_alpha_001", ownerSubject: ownerA,
      address: "alpha@gamgam.com", status: "active", now
    });
    await assert.rejects(repository.createMailbox({
      id: "mailbox_owner_alpha_002", ownerSubject: ownerA,
      address: "another@gamgam.com", status: "active", now
    }), /UNIQUE/);
    await assert.rejects(repository.createMailbox({
      id: "mailbox_owner_bravo_001", ownerSubject: ownerB,
      address: "ALPHA@gamgam.com", status: "active", now
    }), /UNIQUE/);
  } finally {
    database.close();
  }
});
