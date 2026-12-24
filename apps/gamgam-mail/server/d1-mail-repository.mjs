/**
 * D1 persistence for GAMGAM Mail.
 *
 * The caller must supply ownerSubject only from a validated GAMGAM Account
 * session. Inbound ingestion must be called only after a trusted provider
 * webhook/signature has been verified. This module does not authenticate
 * browser input, parse MIME, receive network traffic, or send email.
 */
const SUBJECT = /^[A-Za-z0-9_-]{16,128}$/;
const ID = /^[A-Za-z0-9_-]{16,128}$/;
const FOLDERS = new Set(["inbox", "sent", "drafts", "spam", "trash"]);
const MAX_PAGE_SIZE = 50;
const MAX_SUBJECT_LENGTH = 998;
const MAX_BODY_LENGTH = 100_000;

function requireDb(db) {
  if (!db || typeof db.prepare !== "function") {
    throw new TypeError("A dedicated GAMGAM Mail D1 binding is required.");
  }
  return db;
}
function validSubject(value) {
  if (typeof value !== "string" || !SUBJECT.test(value)) {
    throw new TypeError("A validated GAMGAM Account subject is required.");
  }
}
function validId(value, name = "id") {
  if (typeof value !== "string" || !ID.test(value)) throw new TypeError(name + " is invalid.");
}
function normalizeEmail(value, name = "email", { allowEmpty = false } = {}) {
  if (allowEmpty && value === "") return "";
  if (typeof value !== "string" || value.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())) {
    throw new TypeError(name + " must be a valid email address.");
  }
  return value.trim().toLowerCase();
}
function validNow(value, name = "now") {
  if (!Number.isSafeInteger(value) || value < 0) throw new TypeError(name + " must be epoch seconds.");
}
function changed(result) {
  return Number(result?.meta?.changes ?? 0);
}
async function first(db, sql, ...values) {
  return db.prepare(sql).bind(...values).first();
}
async function run(db, sql, ...values) {
  return db.prepare(sql).bind(...values).run();
}
function parseAddresses(value) {
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
function rowMailbox(row) {
  return row ? Object.freeze({
    id: row.id, ownerSubject: row.owner_subject,
    address: row.address_normalized, status: row.status,
    createdAt: row.created_at, updatedAt: row.updated_at
  }) : null;
}
function rowMessage(row, includeBody = false) {
  if (!row) return null;
  const result = {
    id: row.id, mailboxId: row.mailbox_id, providerMessageId: row.provider_message_id,
    direction: row.direction, folder: row.folder, from: row.from_address,
    to: parseAddresses(row.to_addresses_json), subject: row.subject,
    receivedAt: row.received_at, unread: row.is_read === 0
  };
  if (includeBody) result.textBody = row.text_body;
  return Object.freeze(result);
}

export function createD1MailRepository(binding, { createId = () => crypto.randomUUID() } = {}) {
  const db = requireDb(binding);
  if (typeof createId !== "function") throw new TypeError("createId must be a function.");

  return Object.freeze({
    async createMailbox({ id = createId(), ownerSubject, address, status = "provisioning", now }) {
      validId(id);
      validSubject(ownerSubject);
      const normalizedAddress = normalizeEmail(address, "address");
      validNow(now);
      if (!["provisioning", "active", "suspended"].includes(status)) {
        throw new TypeError("Unsupported mailbox status.");
      }
      const result = await run(db,
        "INSERT INTO gamgam_mailboxes(id,owner_subject,address_normalized,status,created_at,updated_at) VALUES(?,?,?,?,?,?)",
        id, ownerSubject, normalizedAddress, status, now, now);
      if (changed(result) !== 1) throw new Error("Mailbox creation did not change a row.");
      return rowMailbox(await first(db, "SELECT * FROM gamgam_mailboxes WHERE id=?", id));
    },

    async findMailboxForOwner(ownerSubject) {
      validSubject(ownerSubject);
      return rowMailbox(await first(db,
        "SELECT * FROM gamgam_mailboxes WHERE owner_subject=?", ownerSubject));
    },

    async hasActiveMailboxAddress(address) {
      const normalizedAddress = normalizeEmail(address, "address");
      const row = await first(db,
        "SELECT id FROM gamgam_mailboxes WHERE address_normalized=? AND status='active'",
        normalizedAddress);
      return Boolean(row);
    },

    /**
     * Store a provider-accepted inbound message. mailboxAddress is the actual
     * envelope recipient selected by the trusted inbound adapter, not a
     * browser-supplied To header. Provider message IDs make retries idempotent.
     */
    async ingestInbound({
      mailboxAddress, providerMessageId, from, to = [], subject = "",
      textBody = "", receivedAt
    }) {
      const address = normalizeEmail(mailboxAddress, "mailboxAddress");
      const sender = normalizeEmail(from, "from", { allowEmpty: true });
      if (typeof providerMessageId !== "string" || providerMessageId.length < 1 ||
          providerMessageId.length > 255) throw new TypeError("providerMessageId is invalid.");
      if (!Array.isArray(to) || to.length > 50) throw new TypeError("to must be an address array.");
      const recipients = to.map((value) => normalizeEmail(value, "to address"));
      if (typeof subject !== "string" || subject.length > MAX_SUBJECT_LENGTH) {
        throw new TypeError("subject is missing or too long.");
      }
      if (typeof textBody !== "string" || textBody.length > MAX_BODY_LENGTH) {
        throw new TypeError("textBody is missing or too long.");
      }
      validNow(receivedAt, "receivedAt");

      const mailbox = await first(db,
        "SELECT id FROM gamgam_mailboxes WHERE address_normalized=? AND status='active'", address);
      if (!mailbox) return null;

      const id = createId();
      validId(id);
      const inserted = await run(db,
        "INSERT INTO gamgam_mail_messages(id,mailbox_id,provider_message_id,direction,folder,from_address,to_addresses_json,subject,text_body,received_at,is_read,created_at) " +
        "VALUES(?,?,?,'inbound','inbox',?,?,?,?,?,0,?) ON CONFLICT(mailbox_id,provider_message_id) DO NOTHING",
        id, mailbox.id, providerMessageId, sender, JSON.stringify(recipients), subject, textBody, receivedAt, receivedAt);
      const row = await first(db,
        "SELECT * FROM gamgam_mail_messages WHERE mailbox_id=? AND provider_message_id=?",
        mailbox.id, providerMessageId);
      return Object.freeze({
        duplicate: changed(inserted) === 0,
        message: rowMessage(row, false)
      });
    },

    async listMessages({ ownerSubject, folder = "inbox", search = "", limit = 25, offset = 0 }) {
      validSubject(ownerSubject);
      if (!FOLDERS.has(folder)) throw new TypeError("Unsupported mail folder.");
      if (!Number.isSafeInteger(limit) || limit < 1 || limit > MAX_PAGE_SIZE ||
          !Number.isSafeInteger(offset) || offset < 0 || offset > 100_000) {
        throw new RangeError("Mail pagination is outside the allowed range.");
      }
      if (typeof search !== "string" || search.length > 200) throw new TypeError("search is too long.");
      const term = search.trim();
      const rows = await db.prepare(
        "SELECT m.* FROM gamgam_mail_messages m " +
        "INNER JOIN gamgam_mailboxes b ON b.id=m.mailbox_id " +
        "WHERE b.owner_subject=? AND m.folder=? " +
        "AND (?='' OR instr(lower(m.subject),lower(?))>0 OR instr(lower(m.from_address),lower(?))>0) " +
        "ORDER BY m.received_at DESC,m.id DESC LIMIT ? OFFSET ?"
      ).bind(ownerSubject, folder, term, term, term, limit, offset).all();
      return Object.freeze({
        items: (rows.results || []).map((row) => rowMessage(row, false)),
        limit, offset
      });
    },

    async getMessage({ ownerSubject, messageId }) {
      validSubject(ownerSubject);
      validId(messageId, "messageId");
      const row = await first(db,
        "SELECT m.* FROM gamgam_mail_messages m " +
        "INNER JOIN gamgam_mailboxes b ON b.id=m.mailbox_id " +
        "WHERE b.owner_subject=? AND m.id=?", ownerSubject, messageId);
      return rowMessage(row, true);
    },

    async setRead({ ownerSubject, messageId, unread }) {
      validSubject(ownerSubject);
      validId(messageId, "messageId");
      if (typeof unread !== "boolean") throw new TypeError("unread must be boolean.");
      const result = await run(db,
        "UPDATE gamgam_mail_messages SET is_read=? WHERE id=? AND mailbox_id IN " +
        "(SELECT id FROM gamgam_mailboxes WHERE owner_subject=?)",
        unread ? 0 : 1, messageId, ownerSubject);
      return changed(result) === 1;
    },

    async moveMessage({ ownerSubject, messageId, folder }) {
      validSubject(ownerSubject);
      validId(messageId, "messageId");
      if (!FOLDERS.has(folder)) throw new TypeError("Unsupported mail folder.");
      const result = await run(db,
        "UPDATE gamgam_mail_messages SET folder=? WHERE id=? AND mailbox_id IN " +
        "(SELECT id FROM gamgam_mailboxes WHERE owner_subject=?)",
        folder, messageId, ownerSubject);
      return changed(result) === 1;
    }
  });
}
