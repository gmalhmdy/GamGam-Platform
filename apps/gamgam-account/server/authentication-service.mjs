/**
 * GAMGAM Account authentication service.
 *
 * This module issues opaque bearer secrets only once. D1 stores SHA-256
 * digests, never raw session tokens. HTTP cookie, CSRF, rate limiting and
 * verification-email delivery belong to the Worker boundary and must be
 * configured before public authentication is enabled.
 */
import { normalizeAccountEmail } from "./account-record-store.mjs";

const SESSION_TTL_SECONDS = 30 * 24 * 60 * 60;
const TOKEN_BYTES = 32;

function requireFunction(value, name) {
  if (typeof value !== "function") throw new TypeError(name + " must be a function.");
  return value;
}

function base64url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

async function digestToken(token, cryptoProvider) {
  const bytes = new TextEncoder().encode(token);
  const digest = await cryptoProvider.subtle.digest("SHA-256", bytes);
  return base64url(new Uint8Array(digest));
}

function randomToken(cryptoProvider) {
  return base64url(cryptoProvider.getRandomValues(new Uint8Array(TOKEN_BYTES)));
}

function validNow(now) {
  if (!Number.isSafeInteger(now) || now < 0) throw new TypeError("now must be epoch seconds.");
}

export class AccountAuthenticationError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "AccountAuthenticationError";
    this.code = code;
  }
}

/**
 * @param {{
 *  repositories: {
 *    accounts: { findByEmail(email:string):Promise<object|null>, findBySubject(subject:string):Promise<object|null> },
 *    credentials: { findBySubject(subject:string):Promise<object|null> },
 *    sessions: { create(record:object, now:number):Promise<object|null>, find(hash:string,now:number):Promise<object|null>, revoke(hash:string,now:number):Promise<object|null> }
 *  },
 *  verifyPassword: (password:string, hash:string)=>Promise<boolean>,
 *  dummyPasswordHash: string,
 *  crypto?: Crypto,
 *  now?: ()=>number
 * }} options
 */
export function createAccountAuthenticationService(options) {
  const repositories = options?.repositories;
  if (!repositories?.accounts || !repositories?.credentials || !repositories?.sessions) {
    throw new TypeError("Account, credential and session repositories are required.");
  }
  const verifyPassword = requireFunction(options.verifyPassword, "verifyPassword");
  if (typeof options.dummyPasswordHash !== "string" || options.dummyPasswordHash.length < 20) {
    throw new TypeError("A precomputed dummy password hash is required.");
  }
  const cryptoProvider = options.crypto ?? globalThis.crypto;
  if (!cryptoProvider?.subtle || typeof cryptoProvider.getRandomValues !== "function") {
    throw new TypeError("Web Crypto is required.");
  }
  const nowProvider = options.now ?? (() => Math.floor(Date.now() / 1000));
  requireFunction(nowProvider, "now");

  return Object.freeze({
    async login({ email, password }) {
      const normalizedEmail = normalizeAccountEmail(email);
      if (typeof password !== "string" || password.length === 0 || new TextEncoder().encode(password).length > 1024) {
        throw new TypeError("Password is outside the allowed range.");
      }
      const now = nowProvider();
      validNow(now);
      const account = await repositories.accounts.findByEmail(normalizedEmail);
      const credential = account ? await repositories.credentials.findBySubject(account.subject) : null;
      const candidateHash = credential?.hash ?? options.dummyPasswordHash;
      const passwordMatches = await verifyPassword(password, candidateHash);

      // The account store enforces this invariant for D1 writes, but the
      // authentication boundary must fail closed even for legacy or test
      // repositories that return an inconsistent active/unverified record.
      if (!account || account.status !== "active" || account.emailVerifiedAt == null ||
          !credential || !passwordMatches) {
        return null;
      }

      const sessionToken = randomToken(cryptoProvider);
      const sessionHash = await digestToken(sessionToken, cryptoProvider);
      const session = await repositories.sessions.create({
        sessionHash,
        subject: account.subject,
        createdAt: now,
        expiresAt: now + SESSION_TTL_SECONDS,
        revokedAt: null
      }, now);
      if (!session) throw new AccountAuthenticationError("SESSION_CREATE_FAILED", "Could not create an account session.");

      return Object.freeze({
        sessionToken,
        expiresAt: session.expiresAt,
        account: Object.freeze({ subject: account.subject, email: account.email })
      });
    },

    async authenticate(sessionToken) {
      if (typeof sessionToken !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(sessionToken)) return null;
      const now = nowProvider();
      validNow(now);
      const sessionHash = await digestToken(sessionToken, cryptoProvider);
      const session = await repositories.sessions.find(sessionHash, now);
      if (!session) return null;
      const account = await repositories.accounts.findBySubject(session.subject);
      if (!account || account.status !== "active" || account.emailVerifiedAt == null) return null;
      return Object.freeze({
        subject: account.subject,
        email: account.email,
        sessionExpiresAt: session.expiresAt
      });
    },

    async logout(sessionToken) {
      if (typeof sessionToken !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(sessionToken)) return false;
      const now = nowProvider();
      validNow(now);
      const sessionHash = await digestToken(sessionToken, cryptoProvider);
      return Boolean(await repositories.sessions.revoke(sessionHash, now));
    }
  });
}

export const ACCOUNT_SESSION_TTL_SECONDS = SESSION_TTL_SECONDS;
