/**
 * Cloudflare D1 repositories for GAMGAM central identity.
 *
 * Bind a dedicated GAMGAM database as env.GAMGAM_ACCOUNT_DB. This adapter
 * never creates a database, provisions resources, or accesses Nakla data.
 * D1 batch() is used for multi-statement atomic state transitions.
 */
import { normalizeAccountEmail } from "./account-record-store.mjs";

const HASH = /^[A-Za-z0-9_-]{43}$/;
const SUBJECT = /^[A-Za-z0-9_-]{16,128}$/;
const PURPOSES = new Set(["email_verification", "password_reset"]);

function requireDb(db) {
  if (!db || typeof db.prepare !== "function" || typeof db.batch !== "function") {
    throw new TypeError("A Cloudflare D1 binding is required.");
  }
  return db;
}
function validNow(now) {
  if (!Number.isSafeInteger(now) || now < 0) throw new TypeError("now must be epoch seconds.");
}
function validSubject(subject) {
  if (typeof subject !== "string" || !SUBJECT.test(subject)) throw new TypeError("Invalid account subject.");
}
function validHash(value, name) {
  if (typeof value !== "string" || !HASH.test(value)) throw new TypeError(name + " must be a SHA-256 base64url digest.");
}
function changed(result) {
  return Number(result?.meta?.changes ?? 0);
}
function rowAccount(row) {
  return row ? Object.freeze({
    subject: row.subject, email: row.email_normalized,
    emailVerifiedAt: row.email_verified_at, status: row.status,
    createdAt: row.created_at, updatedAt: row.updated_at
  }) : null;
}
function rowSession(row) {
  return row ? Object.freeze({
    sessionHash: row.session_hash, subject: row.subject,
    createdAt: row.created_at, expiresAt: row.expires_at,
    revokedAt: row.revoked_at, rotationId: row.rotation_id ?? null
  }) : null;
}
function rowToken(row) {
  return row ? Object.freeze({
    tokenHash: row.token_hash, subject: row.subject, purpose: row.purpose,
    createdAt: row.created_at, expiresAt: row.expires_at, consumedAt: row.consumed_at,
    consumptionId: row.consumption_id ?? null
  }) : null;
}
function rowCode(row) {
  return row ? Object.freeze({
    codeHash: row.code_hash, clientId: row.client_id, redirectUri: row.redirect_uri,
    codeChallenge: row.code_challenge, subject: row.subject,
    createdAt: row.created_at, expiresAt: row.expires_at, consumedAt: row.consumed_at
  }) : null;
}
async function first(db, sql, ...values) {
  return db.prepare(sql).bind(...values).first();
}
async function run(db, sql, ...values) {
  return db.prepare(sql).bind(...values).run();
}
function validAccountRecord(record) {
  if (!record || typeof record !== "object") throw new TypeError("Account record is required.");
  validSubject(record.subject);
  const email = normalizeAccountEmail(record.email);
  if (!["pending_verification", "active", "disabled"].includes(record.status)) throw new TypeError("Invalid account status.");
  validNow(record.createdAt); validNow(record.updatedAt);
  if (record.updatedAt < record.createdAt) throw new TypeError("Invalid account timestamps.");
  if (record.emailVerifiedAt !== null && record.emailVerifiedAt !== undefined) validNow(record.emailVerifiedAt);
  if (record.status === "active" && record.emailVerifiedAt == null) throw new TypeError("Active account requires verified email.");
  return { ...record, email };
}
function validToken(record, now) {
  validHash(record.tokenHash, "tokenHash"); validSubject(record.subject); validNow(now);
  if (!PURPOSES.has(record.purpose) || !Number.isSafeInteger(record.createdAt) ||
      !Number.isSafeInteger(record.expiresAt) || record.createdAt > now ||
      record.expiresAt <= now || record.consumedAt != null) throw new TypeError("Invalid or inactive action token.");
  const max = record.purpose === "email_verification" ? 86400 : 1800;
  if (record.expiresAt <= record.createdAt || record.expiresAt - record.createdAt > max) throw new TypeError("Action-token lifetime is invalid.");
}
function validSession(record, now) {
  validHash(record.sessionHash, "sessionHash"); validSubject(record.subject); validNow(now);
  if (!Number.isSafeInteger(record.createdAt) || !Number.isSafeInteger(record.expiresAt) ||
      record.createdAt > now || record.expiresAt <= now || record.expiresAt - record.createdAt > 2592000 ||
      record.revokedAt != null) throw new TypeError("Invalid or inactive session.");
}

export function createD1AccountRepositories(binding) {
  const db = requireDb(binding);
  return Object.freeze({
    accounts: Object.freeze({
      async createUniqueEmail(input) {
        const r = validAccountRecord(input);
        const result = await run(db,
          "INSERT INTO gamgam_accounts(subject,email_normalized,email_verified_at,status,created_at,updated_at) VALUES(?,?,?,?,?,?)",
          r.subject, r.email, r.emailVerifiedAt ?? null, r.status, r.createdAt, r.updatedAt);
        if (!changed(result)) throw new Error("Account insert did not change a row.");
        return rowAccount(await first(db, "SELECT * FROM gamgam_accounts WHERE subject = ?", r.subject));
      },
      async findBySubject(subject) {
        validSubject(subject);
        return rowAccount(await first(db, "SELECT * FROM gamgam_accounts WHERE subject = ?", subject));
      },
      async findByEmail(email) {
        return rowAccount(await first(db, "SELECT * FROM gamgam_accounts WHERE email_normalized = ?", normalizeAccountEmail(email)));
      }
    }),

    credentials: Object.freeze({
      async create({ subject, hash, algorithm, now }) {
        validSubject(subject); validNow(now);
        if (typeof hash !== "string" || hash.length < 20 || typeof algorithm !== "string" || !algorithm.trim()) throw new TypeError("A password hash and algorithm are required.");
        const r = await run(db, "INSERT INTO gamgam_credentials(subject,password_hash,password_algorithm,updated_at) VALUES(?,?,?,?)", subject, hash, algorithm, now);
        return changed(r) === 1;
      },
      async findBySubject(subject) {
        validSubject(subject);
        const row = await first(db, "SELECT subject,password_hash,password_algorithm,updated_at FROM gamgam_credentials WHERE subject = ?", subject);
        return row ? Object.freeze({ subject: row.subject, hash: row.password_hash, algorithm: row.password_algorithm, updatedAt: row.updated_at }) : null;
      }
    }),

    actionTokens: Object.freeze({
      async create(record, now) {
        validToken(record, now);
        const r = await run(db, "INSERT INTO gamgam_action_tokens(token_hash,subject,purpose,created_at,expires_at,consumed_at) VALUES(?,?,?,?,?,NULL)",
          record.tokenHash, record.subject, record.purpose, record.createdAt, record.expiresAt);
        return changed(r) === 1;
      },
      async consume({ tokenHash, subject, purpose, now }) {
        validHash(tokenHash, "tokenHash"); validSubject(subject); validNow(now);
        if (!PURPOSES.has(purpose)) throw new TypeError("Unsupported token purpose.");
        const r = await run(db, "UPDATE gamgam_action_tokens SET consumed_at=? WHERE token_hash=? AND subject=? AND purpose=? AND consumed_at IS NULL AND created_at<=? AND expires_at>?",
          now, tokenHash, subject, purpose, now, now);
        if (changed(r) !== 1) return null;
        return rowToken(await first(db, "SELECT * FROM gamgam_action_tokens WHERE token_hash=?", tokenHash));
      }
    }),

    sessions: Object.freeze({
      async create(record, now) {
        validSession(record, now);
        const r = await run(db, "INSERT INTO gamgam_sessions(session_hash,subject,created_at,expires_at,revoked_at) VALUES(?,?,?,?,NULL)",
          record.sessionHash, record.subject, record.createdAt, record.expiresAt);
        return changed(r) === 1 ? rowSession(await first(db, "SELECT * FROM gamgam_sessions WHERE session_hash=?", record.sessionHash)) : null;
      },
      async find(sessionHash, now) {
        validHash(sessionHash, "sessionHash"); validNow(now);
        return rowSession(await first(db, "SELECT * FROM gamgam_sessions WHERE session_hash=? AND created_at<=? AND expires_at>? AND revoked_at IS NULL",
          sessionHash, now, now));
      },
      async revoke(sessionHash, now) {
        validHash(sessionHash, "sessionHash"); validNow(now);
        const r = await run(db, "UPDATE gamgam_sessions SET revoked_at=? WHERE session_hash=? AND created_at<=? AND expires_at>? AND revoked_at IS NULL",
          now, sessionHash, now, now);
        return changed(r) === 1 ? rowSession(await first(db, "SELECT * FROM gamgam_sessions WHERE session_hash=?", sessionHash)) : null;
      },
      async rotate({ currentSessionHash, replacement, now }) {
        validHash(currentSessionHash, "currentSessionHash"); validSession(replacement, now);
        if (replacement.createdAt !== now || replacement.sessionHash === currentSessionHash) throw new TypeError("Invalid session rotation.");
        const rotationId = globalThis.crypto.randomUUID();
        const results = await db.batch([
          db.prepare("UPDATE gamgam_sessions SET revoked_at=?, rotation_id=? WHERE session_hash=? AND subject=? AND created_at<=? AND expires_at>? AND revoked_at IS NULL")
            .bind(now, rotationId, currentSessionHash, replacement.subject, now, now),
          db.prepare("INSERT INTO gamgam_sessions(session_hash,subject,created_at,expires_at,revoked_at) SELECT ?,subject,?,?,NULL FROM gamgam_sessions WHERE session_hash=? AND revoked_at=? AND rotation_id=?")
            .bind(replacement.sessionHash, replacement.createdAt, replacement.expiresAt, currentSessionHash, now, rotationId)
        ]);
        if (changed(results[0]) !== 1 || changed(results[1]) !== 1) return null;
        return rowSession(await first(db, "SELECT * FROM gamgam_sessions WHERE session_hash=?", replacement.sessionHash));
      }
    }),

    authorizationCodes: Object.freeze({
      async create(record) {
        validHash(record.codeHash, "codeHash"); validSubject(record.subject);
        if (![record.clientId, record.redirectUri, record.codeChallenge].every(v => typeof v === "string" && v.length > 0) ||
            !Number.isSafeInteger(record.createdAt) || !Number.isSafeInteger(record.expiresAt) ||
            record.expiresAt <= record.createdAt || record.expiresAt - record.createdAt > 120) throw new TypeError("Invalid authorization code.");
        const r = await run(db, "INSERT INTO gamgam_authorization_codes(code_hash,client_id,redirect_uri,code_challenge,subject,created_at,expires_at,consumed_at) VALUES(?,?,?,?,?,?,?,NULL)",
          record.codeHash, record.clientId, record.redirectUri, record.codeChallenge, record.subject, record.createdAt, record.expiresAt);
        return changed(r) === 1;
      },
      async find(codeHash) {
        validHash(codeHash, "codeHash");
        return rowCode(await first(db, "SELECT * FROM gamgam_authorization_codes WHERE code_hash=?", codeHash));
      },
      async consumeAuthorizationCode({ codeHash, clientId, redirectUri, codeChallenge, now }) {
        validHash(codeHash, "codeHash"); validNow(now);
        const r = await run(db, "UPDATE gamgam_authorization_codes SET consumed_at=? WHERE code_hash=? AND client_id=? AND redirect_uri=? AND code_challenge=? AND consumed_at IS NULL AND created_at<=? AND expires_at>?",
          now, codeHash, clientId, redirectUri, codeChallenge, now, now);
        if (changed(r) !== 1) return null;
        return rowCode(await first(db, "SELECT * FROM gamgam_authorization_codes WHERE code_hash=?", codeHash));
      }
    }),

    async verifyEmailAndConsumeToken({ tokenHash, subject, purpose, now }) {
      validHash(tokenHash, "tokenHash"); validSubject(subject); validNow(now);
      if (purpose !== "email_verification") throw new TypeError("Invalid verification purpose.");
      const consumptionId = globalThis.crypto.randomUUID();
      const results = await db.batch([
        db.prepare(`UPDATE gamgam_action_tokens SET consumed_at=?, consumption_id=?
          WHERE token_hash=? AND subject=? AND purpose='email_verification'
            AND consumed_at IS NULL AND created_at<=? AND expires_at>?
            AND EXISTS (SELECT 1 FROM gamgam_accounts a WHERE a.subject=? AND a.status='pending_verification' AND a.email_verified_at IS NULL)`)
          .bind(now, consumptionId, tokenHash, subject, now, now, subject),
        db.prepare(`UPDATE gamgam_accounts SET email_verified_at=?, status='active', updated_at=?
          WHERE subject=? AND status='pending_verification' AND email_verified_at IS NULL
            AND EXISTS (SELECT 1 FROM gamgam_action_tokens t WHERE t.token_hash=? AND t.subject=? AND t.purpose='email_verification' AND t.consumed_at=? AND t.consumption_id=?)`)
          .bind(now, now, subject, tokenHash, subject, now, consumptionId)
      ]);
      if (changed(results[0]) !== 1 || changed(results[1]) !== 1) return null;
      return rowAccount(await first(db, "SELECT * FROM gamgam_accounts WHERE subject=?", subject));
    },

    async resetPasswordAndConsumeToken({ tokenHash, subject, purpose, passwordCredential, now }) {
      validHash(tokenHash, "tokenHash"); validSubject(subject); validNow(now);
      if (purpose !== "password_reset" || !passwordCredential ||
          typeof passwordCredential.hash !== "string" || passwordCredential.hash.length < 20 ||
          typeof passwordCredential.algorithm !== "string" || !passwordCredential.algorithm.trim() ||
          Object.hasOwn(passwordCredential, "password")) throw new TypeError("A hashed password credential is required.");
      const consumptionId = globalThis.crypto.randomUUID();
      const results = await db.batch([
        db.prepare(`UPDATE gamgam_action_tokens SET consumed_at=?, consumption_id=?
          WHERE token_hash=? AND subject=? AND purpose='password_reset'
            AND consumed_at IS NULL AND created_at<=? AND expires_at>?
            AND EXISTS (SELECT 1 FROM gamgam_accounts a WHERE a.subject=? AND a.status='active')
            AND EXISTS (SELECT 1 FROM gamgam_credentials c WHERE c.subject=?)`)
          .bind(now, consumptionId, tokenHash, subject, now, now, subject, subject),
        db.prepare(`UPDATE gamgam_credentials SET password_hash=?, password_algorithm=?, updated_at=?
          WHERE subject=? AND EXISTS (SELECT 1 FROM gamgam_action_tokens t WHERE t.token_hash=? AND t.subject=? AND t.purpose='password_reset' AND t.consumed_at=? AND t.consumption_id=?)`)
          .bind(passwordCredential.hash, passwordCredential.algorithm, now, subject, tokenHash, subject, now, consumptionId),
        db.prepare(`UPDATE gamgam_sessions SET revoked_at=?
          WHERE subject=? AND revoked_at IS NULL AND created_at<=? AND expires_at>?
            AND EXISTS (SELECT 1 FROM gamgam_action_tokens t
              WHERE t.token_hash=? AND t.subject=? AND t.purpose='password_reset'
                AND t.consumed_at=? AND t.consumption_id=?)`)
          .bind(now, subject, now, now, tokenHash, subject, now, consumptionId)
      ]);
      if (changed(results[0]) !== 1 || changed(results[1]) !== 1) return null;
      return Object.freeze({ subject, credentialUpdatedAt: now });
    }
  });
}
