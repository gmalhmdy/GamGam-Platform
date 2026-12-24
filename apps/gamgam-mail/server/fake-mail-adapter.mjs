/**
 * GAMGAM Mail provider-neutral fake adapter.
 *
 * TEST-ONLY: deterministic in-memory synthetic data. This module performs no
 * network requests, DNS lookups, SMTP delivery, persistence, or provider calls.
 * It must never be wired into a production mailbox route as a live provider.
 */

const FOLDERS = new Set(["inbox", "sent", "drafts", "spam", "trash"]);
const MAX_PAGE_SIZE = 50;
const MAX_ATTACHMENTS = 5;
const DEFAULT_MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;
const MAX_SUBJECT_LENGTH = 998;
const MAX_BODY_LENGTH = 100_000;
const SEND_WINDOW_MS = 60_000;
const SEND_LIMIT_PER_WINDOW = 5;

const ok = (data) => ({ ok: true, data });
const fail = (code, message, retryable = false) => ({
  ok: false,
  error: { code, message, retryable }
});
const clone = (value) => JSON.parse(JSON.stringify(value));

function validEmail(value) {
  return typeof value === "string" &&
    value.length <= 254 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function normalizeMessage(input, maxAttachmentBytes) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { error: fail("INVALID_INPUT", "A message object is required.") };
  }
  const to = Array.isArray(input.to) ? input.to : [];
  if (to.length < 1 || to.length > 20 || !to.every(validEmail)) {
    return { error: fail("INVALID_RECIPIENTS", "Provide between 1 and 20 valid recipients.") };
  }
  if (typeof input.subject !== "string" || input.subject.length > MAX_SUBJECT_LENGTH) {
    return { error: fail("INVALID_SUBJECT", "The subject is missing or too long.") };
  }
  if (typeof input.body !== "string" || input.body.length > MAX_BODY_LENGTH) {
    return { error: fail("INVALID_BODY", "The message body is missing or too long.") };
  }
  const attachments = input.attachments ?? [];
  if (!Array.isArray(attachments) || attachments.length > MAX_ATTACHMENTS) {
    return { error: fail("ATTACHMENT_LIMIT", "A message may contain at most 5 attachment records.") };
  }
  let totalBytes = 0;
  const safeAttachments = [];
  for (const attachment of attachments) {
    if (!attachment || typeof attachment !== "object" ||
        typeof attachment.filename !== "string" ||
        attachment.filename.length < 1 || attachment.filename.length > 255 ||
        typeof attachment.contentType !== "string" ||
        attachment.contentType.length > 127 ||
        !Number.isSafeInteger(attachment.sizeBytes) || attachment.sizeBytes < 0) {
      return { error: fail("INVALID_ATTACHMENT", "Attachment metadata is invalid.") };
    }
    totalBytes += attachment.sizeBytes;
    if (!Number.isSafeInteger(totalBytes) || totalBytes > maxAttachmentBytes) {
      return { error: fail("ATTACHMENT_TOO_LARGE", "Total attachment size exceeds the configured limit.") };
    }
    safeAttachments.push({
      filename: attachment.filename,
      contentType: attachment.contentType,
      sizeBytes: attachment.sizeBytes
    });
  }
  return {
    value: {
      to: [...to],
      subject: input.subject,
      body: input.body,
      attachments: safeAttachments
    }
  };
}

export function createFakeMailAdapter({
  now = () => 1_800_000_000_000,
  maxAttachmentBytes = DEFAULT_MAX_ATTACHMENT_BYTES,
  failureMode = null
} = {}) {
  if (typeof now !== "function") throw new TypeError("now must be a function.");
  if (!Number.isSafeInteger(maxAttachmentBytes) || maxAttachmentBytes < 0) {
    throw new TypeError("maxAttachmentBytes must be a non-negative safe integer.");
  }

  const mailboxes = new Map([
    ["mbx_demo_alex", {
      id: "mbx_demo_alex",
      ownerSubject: "user_demo_alex_0001",
      address: "alex.demo@gamgam.test",
      status: "active"
    }],
    ["mbx_demo_sara", {
      id: "mbx_demo_sara",
      ownerSubject: "user_demo_sara_0002",
      address: "sara.demo@gamgam.test",
      status: "active"
    }]
  ]);

  const messages = new Map([
    ["msg_demo_001", {
      id: "msg_demo_001", mailboxId: "mbx_demo_alex", folder: "inbox",
      from: "welcome@example.test", to: ["alex.demo@gamgam.test"],
      subject: "رسالة ترحيب تجريبية", body: "هذه رسالة اصطناعية للاختبار فقط.",
      attachments: [], receivedAt: 1_799_999_900_000, delivery: "synthetic"
    }],
    ["msg_demo_002", {
      id: "msg_demo_002", mailboxId: "mbx_demo_alex", folder: "inbox",
      from: "team@example.test", to: ["alex.demo@gamgam.test"],
      subject: "اختبار صندوق الوارد", body: "لا تحتوي هذه الرسالة على بيانات حقيقية.",
      attachments: [], receivedAt: 1_799_999_800_000, delivery: "synthetic"
    }],
    ["msg_demo_003", {
      id: "msg_demo_003", mailboxId: "mbx_demo_sara", folder: "inbox",
      from: "notice@example.test", to: ["sara.demo@gamgam.test"],
      subject: "رسالة حساب تجريبية", body: "بيانات وهمية منفصلة لصندوق آخر.",
      attachments: [], receivedAt: 1_799_999_700_000, delivery: "synthetic"
    }]
  ]);

  const sendHistory = new Map();
  let sequence = 0;

  function authorized(mailboxId, context) {
    const mailbox = mailboxes.get(mailboxId);
    return Boolean(mailbox &&
      typeof context?.actorSubject === "string" &&
      mailbox.ownerSubject === context.actorSubject);
  }

  function maybeFailure(operation) {
    if (failureMode === operation) {
      return fail("PROVIDER_UNAVAILABLE", "The simulated mail provider is temporarily unavailable.", true);
    }
    if (failureMode === "rate_limit" && operation === "sendMessage") {
      return fail("RATE_LIMITED", "The simulated sending limit has been reached.", true);
    }
    return null;
  }

  function sortedMailboxMessages(mailboxId) {
    return [...messages.values()]
      .filter((message) => message.mailboxId === mailboxId)
      .sort((a, b) => b.receivedAt - a.receivedAt || a.id.localeCompare(b.id));
  }

  function publicMetadata(message) {
    return {
      id: message.id,
      folder: message.folder,
      from: message.from,
      to: [...message.to],
      subject: message.subject,
      receivedAt: message.receivedAt,
      attachmentCount: message.attachments.length,
      delivery: message.delivery
    };
  }

  function makeMessage(mailboxId, input, folder, delivery = "synthetic") {
    const normalized = normalizeMessage(input, maxAttachmentBytes);
    if (normalized.error) return normalized;
    sequence += 1;
    const timestamp = now();
    const id = `msg_fake_${String(sequence).padStart(6, "0")}`;
    const message = {
      id,
      mailboxId,
      folder,
      from: mailboxes.get(mailboxId).address,
      ...normalized.value,
      receivedAt: timestamp,
      delivery
    };
    messages.set(id, message);
    return { value: clone(message) };
  }

  function checkSendLimit(mailboxId) {
    const timestamp = now();
    const recent = (sendHistory.get(mailboxId) ?? [])
      .filter((sentAt) => timestamp - sentAt < SEND_WINDOW_MS);
    if (recent.length >= SEND_LIMIT_PER_WINDOW) {
      sendHistory.set(mailboxId, recent);
      return false;
    }
    recent.push(timestamp);
    sendHistory.set(mailboxId, recent);
    return true;
  }

  return Object.freeze({
    async getCapabilities() {
      return ok({
        adapter: "fake",
        testOnly: true,
        protocols: [],
        operations: [
          "verifyDomain", "getMailboxStatus", "listMessages", "getMessage",
          "sendMessage", "createDraft", "updateDraft", "deleteMessage",
          "moveMessage", "reply", "forward", "exportMailbox"
        ],
        realDelivery: false,
        persistentStorage: false
      });
    },

    async verifyDomain(domain) {
      if (typeof domain !== "string" || !/^[a-z0-9.-]+$/i.test(domain) || domain.length > 253) {
        return fail("INVALID_INPUT", "A valid domain name is required.");
      }
      return ok({
        domain: domain.toLowerCase(),
        verified: false,
        readOnly: true,
        checked: false,
        note: "Fake adapter does not query DNS or verify domain ownership."
      });
    },

    async getMailboxStatus(mailboxId, context) {
      const failure = maybeFailure("getMailboxStatus");
      if (failure) return failure;
      if (!authorized(mailboxId, context)) return fail("NOT_FOUND", "Mailbox is unavailable.");
      const mailbox = mailboxes.get(mailboxId);
      return ok({
        mailboxId: mailbox.id,
        address: mailbox.address,
        status: "simulated",
        ownerAuthorized: true,
        realProviderConnected: false
      });
    },

    async listMessages(mailboxId, query = {}, context) {
      const failure = maybeFailure("listMessages");
      if (failure) return failure;
      if (!authorized(mailboxId, context)) return fail("NOT_FOUND", "Mailbox is unavailable.");
      const folder = query.folder ?? "inbox";
      if (!FOLDERS.has(folder)) return fail("INVALID_FOLDER", "Unsupported mail folder.");
      const pageSize = query.pageSize ?? 20;
      if (!Number.isSafeInteger(pageSize) || pageSize < 1) {
        return fail("INVALID_PAGINATION", "Page size must be a positive integer.");
      }
      const boundedPageSize = Math.min(pageSize, MAX_PAGE_SIZE);
      const cursor = query.cursor ?? 0;
      if (!Number.isSafeInteger(cursor) || cursor < 0) {
        return fail("INVALID_CURSOR", "Cursor must be a non-negative integer.");
      }
      const search = typeof query.search === "string" ? query.search.trim().toLowerCase() : "";
      let filtered = sortedMailboxMessages(mailboxId).filter((message) => message.folder === folder);
      if (search) {
        filtered = filtered.filter((message) =>
          message.subject.toLowerCase().includes(search) ||
          message.from.toLowerCase().includes(search) ||
          message.to.some((address) => address.toLowerCase().includes(search))
        );
      }
      const page = filtered.slice(cursor, cursor + boundedPageSize);
      const nextCursor = cursor + page.length < filtered.length ? cursor + page.length : null;
      return ok({
        items: page.map(publicMetadata),
        pageSize: boundedPageSize,
        nextCursor
      });
    },

    async getMessage(mailboxId, messageId, context) {
      const failure = maybeFailure("getMessage");
      if (failure) return failure;
      if (!authorized(mailboxId, context)) return fail("NOT_FOUND", "Message is unavailable.");
      const message = messages.get(messageId);
      if (!message || message.mailboxId !== mailboxId) {
        return fail("NOT_FOUND", "Message is unavailable.");
      }
      return ok(clone(message));
    },

    async sendMessage(mailboxId, input, context) {
      const failure = maybeFailure("sendMessage");
      if (failure) return failure;
      if (!authorized(mailboxId, context)) return fail("NOT_FOUND", "Mailbox is unavailable.");
      if (context?.confirmed !== true) {
        return fail("CONFIRMATION_REQUIRED", "An explicit send confirmation is required.");
      }
      if (!checkSendLimit(mailboxId)) {
        return fail("RATE_LIMITED", "The simulated sending limit has been reached.", true);
      }
      const created = makeMessage(mailboxId, input, "sent", "simulated_not_delivered");
      return created.error ?? ok({
        message: publicMetadata(created.value),
        delivery: "simulated_not_delivered",
        note: "No email was sent and no external provider was contacted."
      });
    },

    async createDraft(mailboxId, input, context) {
      const failure = maybeFailure("createDraft");
      if (failure) return failure;
      if (!authorized(mailboxId, context)) return fail("NOT_FOUND", "Mailbox is unavailable.");
      const created = makeMessage(mailboxId, input, "drafts");
      return created.error ?? ok({ message: publicMetadata(created.value) });
    },

    async updateDraft(mailboxId, messageId, input, context) {
      const failure = maybeFailure("updateDraft");
      if (failure) return failure;
      if (!authorized(mailboxId, context)) return fail("NOT_FOUND", "Mailbox is unavailable.");
      const existing = messages.get(messageId);
      if (!existing || existing.mailboxId !== mailboxId || existing.folder !== "drafts") {
        return fail("NOT_FOUND", "Draft is unavailable.");
      }
      const normalized = normalizeMessage(input, maxAttachmentBytes);
      if (normalized.error) return normalized;
      const updated = { ...existing, ...normalized.value };
      messages.set(messageId, updated);
      return ok({ message: publicMetadata(updated) });
    },

    async deleteMessage(mailboxId, messageId, context) {
      const failure = maybeFailure("deleteMessage");
      if (failure) return failure;
      if (!authorized(mailboxId, context)) return fail("NOT_FOUND", "Message is unavailable.");
      const existing = messages.get(messageId);
      if (!existing || existing.mailboxId !== mailboxId) return fail("NOT_FOUND", "Message is unavailable.");
      messages.set(messageId, { ...existing, folder: "trash" });
      return ok({ messageId, folder: "trash" });
    },

    async moveMessage(mailboxId, messageId, folder, context) {
      const failure = maybeFailure("moveMessage");
      if (failure) return failure;
      if (!authorized(mailboxId, context)) return fail("NOT_FOUND", "Message is unavailable.");
      if (!FOLDERS.has(folder)) return fail("INVALID_FOLDER", "Unsupported mail folder.");
      const existing = messages.get(messageId);
      if (!existing || existing.mailboxId !== mailboxId) return fail("NOT_FOUND", "Message is unavailable.");
      messages.set(messageId, { ...existing, folder });
      return ok({ messageId, folder });
    },

    async reply(mailboxId, messageId, body, context) {
      const failure = maybeFailure("reply");
      if (failure) return failure;
      if (!authorized(mailboxId, context)) return fail("NOT_FOUND", "Message is unavailable.");
      const original = messages.get(messageId);
      if (!original || original.mailboxId !== mailboxId) return fail("NOT_FOUND", "Message is unavailable.");
      return this.createDraft(mailboxId, {
        to: [original.from],
        subject: /^re:/i.test(original.subject) ? original.subject : `Re: ${original.subject}`,
        body: typeof body === "string" ? body : ""
      }, context);
    },

    async forward(mailboxId, messageId, recipients, body = "", context) {
      const failure = maybeFailure("forward");
      if (failure) return failure;
      if (!authorized(mailboxId, context)) return fail("NOT_FOUND", "Message is unavailable.");
      const original = messages.get(messageId);
      if (!original || original.mailboxId !== mailboxId) return fail("NOT_FOUND", "Message is unavailable.");
      return this.createDraft(mailboxId, {
        to: recipients,
        subject: `Fwd: ${original.subject}`,
        body: `${body}\n\n--- Forwarded message ---\n${original.body}`
      }, context);
    },

    async exportMailbox(mailboxId, context) {
      const failure = maybeFailure("exportMailbox");
      if (failure) return failure;
      if (!authorized(mailboxId, context)) return fail("NOT_FOUND", "Mailbox is unavailable.");
      const exported = sortedMailboxMessages(mailboxId).map((message) =>
        [
          `From ${message.from} ${new Date(message.receivedAt).toUTCString()}`,
          `From: ${message.from}`,
          `To: ${message.to.join(", ")}`,
          `Subject: ${message.subject}`,
          "",
          message.body,
          ""
        ].join("\n")
      ).join("\n");
      return ok({
        format: "mbox",
        filename: "gamgam-mail-demo.mbox",
        messageCount: sortedMailboxMessages(mailboxId).length,
        content: exported,
        syntheticOnly: true
      });
    }
  });
}
