/**
 * Provider-neutral authorization-code repository contract.
 *
 * Production adapters MUST implement consumeAuthorizationCode as one atomic
 * compare-and-set / transaction. The in-memory adapter below is for tests only.
 */

export class AuthorizationCodeStoreError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "AuthorizationCodeStoreError";
    this.code = code;
  }
}

export function createAuthorizationCodeRecord({
  codeHash,
  clientId,
  redirectUri,
  codeChallenge,
  subject,
  now,
  ttlSeconds = 120
}) {
  if (typeof codeHash !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(codeHash)) {
    throw new TypeError("codeHash must be a SHA-256 base64url digest.");
  }
  if (![clientId, redirectUri, codeChallenge, subject].every(
    (value) => typeof value === "string" && value.length > 0
  )) {
    throw new TypeError("Authorization-code bindings must be non-empty strings.");
  }
  if (!Number.isSafeInteger(now) || now < 0) throw new TypeError("now must be epoch seconds.");
  if (!Number.isInteger(ttlSeconds) || ttlSeconds < 1 || ttlSeconds > 120) {
    throw new RangeError("Authorization codes may live for at most 120 seconds.");
  }

  return Object.freeze({
    codeHash,
    clientId,
    redirectUri,
    codeChallenge,
    subject,
    createdAt: now,
    expiresAt: now + ttlSeconds,
    consumedAt: null
  });
}

export function createInMemoryAuthorizationCodeStore() {
  const records = new Map();

  return Object.freeze({
    async create(record) {
      if (!record || typeof record.codeHash !== "string") {
        throw new TypeError("A valid authorization-code record is required.");
      }
      if (records.has(record.codeHash)) {
        throw new AuthorizationCodeStoreError("DUPLICATE_CODE", "Authorization code already exists.");
      }
      records.set(record.codeHash, { ...record });
      return true;
    },

    async find(codeHash) {
      const record = records.get(codeHash);
      return record ? Object.freeze({ ...record }) : null;
    },

    async consumeAuthorizationCode({ codeHash, clientId, redirectUri, codeChallenge, now }) {
      // This synchronous compare-and-set is atomic within this test adapter's
      // single JavaScript isolate. Distributed production stores need a
      // transaction or conditional write with the same predicates.
      const record = records.get(codeHash);
      if (!record || record.consumedAt !== null || record.createdAt > now || now >= record.expiresAt) return null;
      if (record.clientId !== clientId ||
          record.redirectUri !== redirectUri ||
          record.codeChallenge !== codeChallenge) return null;

      record.consumedAt = now;
      return Object.freeze({ ...record });
    }
  });
}

/**
 * Redeems a code only after validating its PKCE verifier. The final store
 * operation must atomically check expiry, bindings, and unused status.
 */
export async function redeemAuthorizationCode({
  store,
  codeHash,
  clientId,
  redirectUri,
  verifier,
  now,
  verifyPkce
}) {
  if (!store || typeof store.find !== "function" ||
      typeof store.consumeAuthorizationCode !== "function") {
    throw new TypeError("A compatible authorization-code store is required.");
  }
  if (typeof verifyPkce !== "function") throw new TypeError("verifyPkce is required.");
  if (!Number.isSafeInteger(now) || now < 0) throw new TypeError("now must be epoch seconds.");

  const candidate = await store.find(codeHash);
  if (!candidate || candidate.createdAt > now || candidate.expiresAt <= now || candidate.consumedAt !== null ||
      candidate.clientId !== clientId || candidate.redirectUri !== redirectUri) {
    return null;
  }

  if (!await verifyPkce({ verifier, challenge: candidate.codeChallenge })) return null;

  return store.consumeAuthorizationCode({
    codeHash,
    clientId,
    redirectUri,
    codeChallenge: candidate.codeChallenge,
    now
  });
}
