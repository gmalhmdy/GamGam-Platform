/**
 * Cloudflare Email Worker intake for GAMGAM Mail.
 *
 * Production deployment stays disabled until a dedicated D1 binding, domain,
 * schema-ready flag, and explicit inbound-enable flag are configured.
 */
import { createD1MailRepository } from "../server/d1-mail-repository.mjs";

const MAX_RAW_BYTES = 1024 * 1024;
const MAX_BODY_LENGTH = 100_000;
const MAX_SUBJECT_LENGTH = 998;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function reject(message, reason) {
  message.setReject(reason);
  return { accepted: false, rejected: true };
}

function validDomain(value) {
  return typeof value === "string" &&
    value.length <= 253 &&
    /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i.test(value);
}

function cloudflareDmarcPass(headers) {
  if (!Array.isArray(headers)) return false;
  const first = headers.find((header) => header?.key === "authentication-results");
  if (!first || typeof first.value !== "string") return false;
  const parts = first.value.split(";");
  const authservId = parts.shift()?.trim().toLowerCase();
  if (authservId !== "mx.cloudflare.net") return false;
  return parts.some((part) => /^\s*dmarc\s*=\s*pass(?:\s|$)/i.test(part));
}

function flattenAddresses(entries) {
  if (!Array.isArray(entries)) return [];
  const result = [];
  for (const entry of entries) {
    if (typeof entry?.address === "string") result.push(entry.address);
    else if (Array.isArray(entry?.group)) {
      for (const member of entry.group) {
        if (typeof member?.address === "string") result.push(member.address);
      }
    }
  }
  return result;
}

async function readBounded(stream, maxBytes) {
  if (!stream || typeof stream.getReader !== "function") throw new TypeError("Raw email stream is unavailable.");
  const reader = stream.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!(value instanceof Uint8Array)) throw new TypeError("Invalid raw email chunk.");
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const output = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    output.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return output;
}

function base64url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

async function idempotencyKey({ recipient, sender, email, cryptoProvider }) {
  const messageId = typeof email.messageId === "string" ? email.messageId.trim() : "";
  if (!messageId) return "cf-noid-" + cryptoProvider.randomUUID();
  const stableFields = [
    recipient,
    messageId,
    sender,
    typeof email.date === "string" ? email.date : "",
    typeof email.subject === "string" ? email.subject : "",
    typeof email.text === "string" ? email.text : ""
  ].join("\u0000");
  const digest = await cryptoProvider.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(stableFields)
  );
  return "cf-" + base64url(new Uint8Array(digest));
}

export function createInboundEmailHandler({
  parseEmail,
  createRepository = createD1MailRepository,
  cryptoProvider = globalThis.crypto,
  now = () => Math.floor(Date.now() / 1000),
  maxRawBytes = MAX_RAW_BYTES
} = {}) {
  if (typeof parseEmail !== "function") throw new TypeError("parseEmail must be a function.");
  if (typeof createRepository !== "function") throw new TypeError("createRepository must be a function.");
  if (!cryptoProvider?.subtle || typeof cryptoProvider.randomUUID !== "function") {
    throw new TypeError("Web Crypto is required.");
  }
  if (!Number.isSafeInteger(maxRawBytes) || maxRawBytes < 1 || maxRawBytes > MAX_RAW_BYTES) {
    throw new TypeError("maxRawBytes is outside the allowed range.");
  }

  return async function email(message, env = {}) {
    if (env.GAMGAM_MAIL_INBOUND_ENABLED !== "true" ||
        env.GAMGAM_MAIL_SCHEMA_READY !== "true" ||
        !env.GAMGAM_MAIL_DB ||
        typeof env.GAMGAM_MAIL_DB.prepare !== "function") {
      return reject(message, "GAMGAM Mail inbound is not configured");
    }
    const domain = String(env.GAMGAM_MAIL_DOMAIN || "").toLowerCase();
    if (!validDomain(domain)) return reject(message, "GAMGAM Mail domain is not configured");

    const recipient = typeof message.to === "string" ? message.to.trim().toLowerCase() : "";
    if (!EMAIL.test(recipient) || !recipient.endsWith("@" + domain)) {
      return reject(message, "Unknown GAMGAM Mail recipient");
    }
    const sender = typeof message.from === "string" ? message.from.trim().toLowerCase() : "";
    if (sender && !EMAIL.test(sender)) return reject(message, "Invalid envelope sender");

    if (Number.isFinite(message.rawSize) && message.rawSize > maxRawBytes) {
      return reject(message, "Message exceeds the GAMGAM Mail size limit");
    }

    const repository = createRepository(env.GAMGAM_MAIL_DB);
    if (typeof repository.hasActiveMailboxAddress !== "function") {
      throw new TypeError("Mail repository must support active-recipient lookup.");
    }
    if (!await repository.hasActiveMailboxAddress(recipient)) {
      return reject(message, "Unknown or inactive GAMGAM Mail recipient");
    }

    const raw = await readBounded(message.raw, maxRawBytes);
    if (!raw) return reject(message, "Message exceeds the GAMGAM Mail size limit");

    let parsed;
    try {
      parsed = await parseEmail(raw);
    } catch {
      return reject(message, "Message format could not be processed");
    }

    if (!cloudflareDmarcPass(parsed?.headers)) {
      return reject(message, "Cloudflare DMARC authentication was not verified");
    }
    if (Array.isArray(parsed.attachments) && parsed.attachments.length > 0) {
      return reject(message, "GAMGAM Mail does not accept attachments yet");
    }

    const subject = typeof parsed.subject === "string" ? parsed.subject : "";
    const textBody = typeof parsed.text === "string" ? parsed.text : "";
    const to = flattenAddresses(parsed.to);
    if (subject.length > MAX_SUBJECT_LENGTH || textBody.length > MAX_BODY_LENGTH ||
        to.length > 50 || !to.every((address) => EMAIL.test(address))) {
      return reject(message, "Message content exceeds the supported limits");
    }

    const receivedAt = now();
    if (!Number.isSafeInteger(receivedAt) || receivedAt < 0) {
      throw new TypeError("now must return epoch seconds.");
    }
    const providerMessageId = await idempotencyKey({
      recipient, sender, email: parsed, cryptoProvider
    });
    const stored = await repository.ingestInbound({
      mailboxAddress: recipient,
      providerMessageId,
      from: sender,
      to,
      subject,
      textBody,
      receivedAt
    });
    if (!stored) return reject(message, "GAMGAM Mail recipient is not active");
    return { accepted: true, duplicate: stored.duplicate === true };
  };
}

export const INBOUND_MAX_RAW_BYTES = MAX_RAW_BYTES;
