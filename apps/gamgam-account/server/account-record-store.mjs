/**
 * Provider-neutral account-record contract.
 *
 * This module deliberately does not accept or store passwords, sessions,
 * verification tokens, or application content. Production adapters must
 * enforce unique normalized email addresses atomically at the database layer.
 */

export class AccountStoreError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "AccountStoreError";
    this.code = code;
  }
}

export function normalizeAccountEmail(email) {
  if (typeof email !== "string") throw new TypeError("email must be a string.");
  const normalized = email.trim().toLowerCase();
  if (normalized.length < 3 || normalized.length > 254 ||
      !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(normalized)) {
    throw new TypeError("email must be a valid address.");
  }
  return normalized;
}

export function createAccountRecord({
  subject,
  email,
  emailVerifiedAt = null,
  status = "pending_verification",
  createdAt,
  updatedAt = createdAt
}) {
  if (typeof subject !== "string" || !/^[A-Za-z0-9_-]{16,128}$/.test(subject)) {
    throw new TypeError("subject must be an opaque stable identifier.");
  }
  const normalizedEmail = normalizeAccountEmail(email);
  if (emailVerifiedAt !== null &&
      (!Number.isSafeInteger(emailVerifiedAt) || emailVerifiedAt < 0)) {
    throw new TypeError("emailVerifiedAt must be epoch seconds or null.");
  }
  if (!["pending_verification", "active", "disabled"].includes(status)) {
    throw new TypeError("Unsupported account status.");
  }
  if (status === "active" && emailVerifiedAt === null) {
    throw new TypeError("An active account must have a verified email.");
  }
  if (!Number.isSafeInteger(createdAt) || createdAt < 0 ||
      !Number.isSafeInteger(updatedAt) || updatedAt < createdAt) {
    throw new TypeError("Account timestamps are invalid.");
  }
  return Object.freeze({
    subject,
    email: normalizedEmail,
    emailVerifiedAt,
    status,
    createdAt,
    updatedAt
  });
}

/**
 * Test-only adapter. Production implementations need a database-enforced
 * unique constraint on normalized email and atomic create semantics.
 */
export function createInMemoryAccountStore() {
  const bySubject = new Map();
  const subjectByEmail = new Map();

  return Object.freeze({
    async createUniqueEmail(record) {
      if (!record || typeof record.subject !== "string" ||
          typeof record.email !== "string") {
        throw new TypeError("A validated account record is required.");
      }
      if (bySubject.has(record.subject)) {
        throw new AccountStoreError("DUPLICATE_SUBJECT", "Account subject already exists.");
      }
      if (subjectByEmail.has(record.email)) {
        throw new AccountStoreError("EMAIL_ALREADY_REGISTERED", "Email is already registered.");
      }
      // No await between uniqueness checks and writes: atomic in this test isolate.
      bySubject.set(record.subject, Object.freeze({ ...record }));
      subjectByEmail.set(record.email, record.subject);
      return Object.freeze({ ...record });
    },

    async findBySubject(subject) {
      const record = bySubject.get(subject);
      return record ? Object.freeze({ ...record }) : null;
    },

    async findByEmail(email) {
      const normalized = normalizeAccountEmail(email);
      const subject = subjectByEmail.get(normalized);
      const record = subject ? bySubject.get(subject) : null;
      return record ? Object.freeze({ ...record }) : null;
    }
  });
}
