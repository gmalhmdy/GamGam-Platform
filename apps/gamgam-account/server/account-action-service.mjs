/**
 * Account action orchestration boundary.
 *
 * This service connects purpose-bound action tokens to account state changes.
 * The repository methods are intentionally transaction-shaped: production
 * adapters MUST consume the token and update the account/credential in ONE
 * database transaction. Separate token.consume() + account.update() calls are
 * not safe and must not be used here.
 *
 * No HTTP routes, email sender, password hasher, or production database are
 * created by this module. Password credentials must be produced by a separately
 * reviewed password-hashing adapter; plaintext passwords are never accepted.
 */

const TOKEN_HASH_PATTERN = /^[A-Za-z0-9_-]{43}$/;
const SUBJECT_PATTERN = /^[A-Za-z0-9_-]{16,128}$/;

export class AccountActionError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "AccountActionError";
    this.code = code;
  }
}

function validateIdentity({ tokenHash, subject, now }) {
  if (typeof tokenHash !== "string" || !TOKEN_HASH_PATTERN.test(tokenHash)) {
    throw new TypeError("tokenHash must be a SHA-256 base64url digest.");
  }
  if (typeof subject !== "string" || !SUBJECT_PATTERN.test(subject)) {
    throw new TypeError("subject must be an opaque stable identifier.");
  }
  if (!Number.isSafeInteger(now) || now < 0) {
    throw new TypeError("now must be epoch seconds.");
  }
}

function requireRepositoryMethod(repository, method) {
  if (!repository || typeof repository[method] !== "function") {
    throw new TypeError(`repository must implement ${method}().`);
  }
}

/**
 * @param {{
 *   verifyEmailAndConsumeToken(input): Promise<object|null>,
 *   resetPasswordAndConsumeToken(input): Promise<object|null>
 * }} repository
 */
export function createAccountActionService({ repository }) {
  requireRepositoryMethod(repository, "verifyEmailAndConsumeToken");
  requireRepositoryMethod(repository, "resetPasswordAndConsumeToken");

  return Object.freeze({
    /**
     * Atomically marks a pending account email as verified and consumes the
     * matching email_verification token. Disabled accounts must be rejected by
     * the repository transaction without consuming the token.
     */
    async verifyEmail({ tokenHash, subject, now }) {
      validateIdentity({ tokenHash, subject, now });
      const result = await repository.verifyEmailAndConsumeToken({
        tokenHash,
        subject,
        purpose: "email_verification",
        now
      });
      return result ?? null;
    },

    /**
     * Atomically replaces a credential and consumes the matching
     * password_reset token. passwordCredential must contain only a password
     * hash produced by a reviewed adapter, never a plaintext password.
     */
    async resetPassword({ tokenHash, subject, passwordCredential, now }) {
      validateIdentity({ tokenHash, subject, now });
      if (!passwordCredential || typeof passwordCredential !== "object" ||
          Array.isArray(passwordCredential) ||
          typeof passwordCredential.hash !== "string" ||
          passwordCredential.hash.length < 20 ||
          typeof passwordCredential.algorithm !== "string" ||
          passwordCredential.algorithm.trim().length === 0 ||
          Object.hasOwn(passwordCredential, "password")) {
        throw new TypeError("passwordCredential must contain a reviewed password hash and algorithm only.");
      }

      const result = await repository.resetPasswordAndConsumeToken({
        tokenHash,
        subject,
        purpose: "password_reset",
        passwordCredential: Object.freeze({ ...passwordCredential }),
        now
      });
      return result ?? null;
    }
  });
}
