/**
 * Provider-neutral, single-use account action-token repository contract.
 *
 * Only SHA-256 token digests are stored. Raw verification/reset tokens are
 * generated and delivered by a separate trusted adapter and must never be
 * logged. The in-memory implementation is test-only.
 */

export class AccountActionTokenStoreError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "AccountActionTokenStoreError";
    this.code = code;
  }
}

const HASH_PATTERN = /^[A-Za-z0-9_-]{43}$/;
const SUBJECT_PATTERN = /^[A-Za-z0-9_-]{16,128}$/;
const MAX_TTL_SECONDS = Object.freeze({
  email_verification: 24 * 60 * 60,
  password_reset: 30 * 60
});

export function createAccountActionTokenRecord({
  tokenHash,
  subject,
  purpose,
  createdAt,
  expiresAt,
  consumedAt = null
}) {
  if (typeof tokenHash !== "string" || !HASH_PATTERN.test(tokenHash)) {
    throw new TypeError("tokenHash must be a SHA-256 base64url digest.");
  }
  if (typeof subject !== "string" || !SUBJECT_PATTERN.test(subject)) {
    throw new TypeError("subject must be an opaque stable identifier.");
  }
  const maxTtl = MAX_TTL_SECONDS[purpose];
  if (!maxTtl) {
    throw new TypeError("Unsupported account action-token purpose.");
  }
  if (!Number.isSafeInteger(createdAt) || createdAt < 0 ||
      !Number.isSafeInteger(expiresAt) || expiresAt <= createdAt ||
      expiresAt - createdAt > maxTtl) {
    throw new RangeError("Account action-token expiry is outside the permitted lifetime.");
  }
  if (consumedAt !== null &&
      (!Number.isSafeInteger(consumedAt) || consumedAt < createdAt || consumedAt > expiresAt)) {
    throw new TypeError("consumedAt must be null or a valid token timestamp.");
  }
  return Object.freeze({
    tokenHash,
    subject,
    purpose,
    createdAt,
    expiresAt,
    consumedAt
  });
}

/**
 * Test-only adapter. Production implementations MUST atomically consume a
 * token while matching its digest, account subject, purpose, and expiry.
 */
export function createInMemoryAccountActionTokenStore() {
  const records = new Map();

  return Object.freeze({
    async create(record, now) {
      if (!Number.isSafeInteger(now) || now < 0) {
        throw new TypeError("now must be epoch seconds.");
      }
      const validated = createAccountActionTokenRecord(record);
      if (validated.createdAt > now || validated.consumedAt !== null ||
          validated.expiresAt <= now) {
        throw new AccountActionTokenStoreError(
          "INACTIVE_TOKEN",
          "A new action token must be active and unexpired."
        );
      }
      if (records.has(validated.tokenHash)) {
        throw new AccountActionTokenStoreError(
          "DUPLICATE_TOKEN",
          "Account action token already exists."
        );
      }
      records.set(validated.tokenHash, { ...validated });
      return true;
    },

    async consume({ tokenHash, subject, purpose, now }) {
      if (!Number.isSafeInteger(now) || now < 0) {
        throw new TypeError("now must be epoch seconds.");
      }
      const record = records.get(tokenHash);
      if (!record || record.consumedAt !== null ||
          record.createdAt > now || record.expiresAt <= now ||
          record.subject !== subject || record.purpose !== purpose) {
        return null;
      }

      // No await between validation and mutation: atomic in this test isolate.
      record.consumedAt = now;
      return Object.freeze({ ...record });
    }
  });
}
