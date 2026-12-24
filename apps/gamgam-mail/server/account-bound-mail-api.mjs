/**
 * Same-origin GAMGAM Mail API handlers.
 *
 * The Account Worker must authenticate its host-only session cookie before
 * calling this module and pass only the verified account principal. Browser
 * input is never accepted as an owner subject.
 */
import { createD1MailRepository } from "./d1-mail-repository.mjs";

const SUBJECT = /^[A-Za-z0-9_-]{16,128}$/;
const FOLDERS = new Set(["inbox", "sent", "drafts", "spam", "trash"]);

function response(status, payload) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
      "referrer-policy": "no-referrer"
    }
  });
}

async function readJson(request, maxBytes = 2048) {
  const declaredHeader = request.headers.get("content-length");
  if (declaredHeader !== null) {
    if (!/^\\d+$/.test(declaredHeader.trim()) || Number(declaredHeader) > maxBytes) return null;
  }
  if (!request.body || typeof request.body.getReader !== "function") return null;

  const reader = request.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!(value instanceof Uint8Array)) {
        await reader.cancel();
        return null;
      }
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
  } catch {
    return null;
  } finally {
    try { reader.releaseLock(); } catch {}
  }

  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  let raw;
  try {
    raw = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
  try {
    const value = JSON.parse(raw);
    return value && typeof value === "object" && !Array.isArray(value) ? value : null;
  } catch {
    return null;
  }
}

function publicMailbox(mailbox) {
  if (!mailbox) return null;
  return {
    id: mailbox.id,
    address: mailbox.address,
    status: mailbox.status,
    createdAt: mailbox.createdAt,
    updatedAt: mailbox.updatedAt
  };
}

export async function handleAccountBoundMailRequest(request, env, account) {
  if (!account || typeof account.subject !== "string" || !SUBJECT.test(account.subject)) {
    return response(401, { status: "error", code: "AUTHENTICATION_REQUIRED" });
  }
  if (!env?.GAMGAM_MAIL_DB || typeof env.GAMGAM_MAIL_DB.prepare !== "function") {
    return response(503, { status: "error", code: "MAIL_STORAGE_UNAVAILABLE" });
  }

  const repository = createD1MailRepository(env.GAMGAM_MAIL_DB);
  const url = new URL(request.url);
  const parts = url.pathname.split("/").filter(Boolean);
  const ownerSubject = account.subject;

  try {
    if (request.method === "GET" && parts.length === 3 &&
        parts[0] === "api" && parts[1] === "mail" && parts[2] === "mailbox") {
      const mailbox = await repository.findMailboxForOwner(ownerSubject);
      return mailbox
        ? response(200, { status: "ok", mailbox: publicMailbox(mailbox) })
        : response(404, { status: "error", code: "MAILBOX_NOT_PROVISIONED" });
    }

    if (request.method === "GET" && parts.length === 3 &&
        parts[0] === "api" && parts[1] === "mail" && parts[2] === "messages") {
      const folder = url.searchParams.get("folder") || "inbox";
      if (!FOLDERS.has(folder)) return response(400, { status: "error", code: "INVALID_FOLDER" });
      const limitValue = url.searchParams.get("limit");
      const offsetValue = url.searchParams.get("offset");
      const limit = limitValue === null ? 25 : Number(limitValue);
      const offset = offsetValue === null ? 0 : Number(offsetValue);
      const result = await repository.listMessages({
        ownerSubject,
        folder,
        search: url.searchParams.get("q") || "",
        limit,
        offset
      });
      return response(200, { status: "ok", ...result });
    }

    if (parts.length === 4 && parts[0] === "api" && parts[1] === "mail" &&
        parts[2] === "messages" && request.method === "GET") {
      const message = await repository.getMessage({ ownerSubject, messageId: parts[3] });
      return message
        ? response(200, { status: "ok", message })
        : response(404, { status: "error", code: "MESSAGE_NOT_FOUND" });
    }

    if (parts.length === 5 && parts[0] === "api" && parts[1] === "mail" &&
        parts[2] === "messages" && request.method === "POST") {
      const body = await readJson(request);
      if (!body) return response(400, { status: "error", code: "INVALID_REQUEST" });
      const messageId = parts[3];
      if (parts[4] === "read") {
        if (typeof body.unread !== "boolean") {
          return response(400, { status: "error", code: "INVALID_REQUEST" });
        }
        const changed = await repository.setRead({ ownerSubject, messageId, unread: body.unread });
        return changed
          ? response(200, { status: "ok", messageId, unread: body.unread })
          : response(404, { status: "error", code: "MESSAGE_NOT_FOUND" });
      }
      if (parts[4] === "move") {
        if (typeof body.folder !== "string" || !FOLDERS.has(body.folder)) {
          return response(400, { status: "error", code: "INVALID_FOLDER" });
        }
        const changed = await repository.moveMessage({ ownerSubject, messageId, folder: body.folder });
        return changed
          ? response(200, { status: "ok", messageId, folder: body.folder })
          : response(404, { status: "error", code: "MESSAGE_NOT_FOUND" });
      }
    }

    if (parts[0] === "api" && parts[1] === "mail") {
      return response(405, { status: "error", code: "METHOD_NOT_ALLOWED" });
    }
    return response(404, { status: "error", code: "NOT_FOUND" });
  } catch (error) {
    if (error instanceof TypeError || error instanceof RangeError) {
      return response(400, { status: "error", code: "INVALID_REQUEST" });
    }
    return response(503, { status: "error", code: "MAIL_STORAGE_UNAVAILABLE" });
  }
}
