import test from "node:test";
import assert from "node:assert/strict";
import { webcrypto } from "node:crypto";
import {
  createAccountAuthenticationService,
  ACCOUNT_SESSION_TTL_SECONDS
} from "../../apps/gamgam-account/server/authentication-service.mjs";

const now = 1_800_000_000;
const subject = "user_opaque_subject_001";
const dummyHash = "pbkdf2-dummy-hash-value-for-timing";

function setup({ status = "active", verifiedAt = now - 10, passwordMatches = true } = {}) {
  const state = {
    account: { subject, email: "person@example.com", status, emailVerifiedAt: verifiedAt },
    credential: { subject, hash: "stored-password-hash" },
    sessions: new Map()
  };
  const repositories = {
    accounts: {
      async findByEmail(email) { return email === state.account.email ? state.account : null; },
      async findBySubject(value) { return value === subject ? state.account : null; }
    },
    credentials: {
      async findBySubject(value) { return value === subject ? state.credential : null; }
    },
    sessions: {
      async create(record) {
        if (state.sessions.has(record.sessionHash)) return null;
        state.sessions.set(record.sessionHash, { ...record });
        return { ...record };
      },
      async find(hash, at) {
        const record = state.sessions.get(hash);
        return record && record.createdAt <= at && record.expiresAt > at && record.revokedAt == null
          ? { ...record } : null;
      },
      async revoke(hash, at) {
        const record = state.sessions.get(hash);
        if (!record || record.revokedAt != null || record.expiresAt <= at) return null;
        record.revokedAt = at;
        return { ...record };
      }
    }
  };
  const calls = { verify: [] };
  const service = createAccountAuthenticationService({
    repositories,
    verifyPassword: async (password, hash) => {
      calls.verify.push({ password, hash });
      return hash === "stored-password-hash" && passwordMatches;
    },
    dummyPasswordHash: dummyHash,
    crypto: webcrypto,
    now: () => now
  });
  return { service, state, calls };
}

test("login creates a random session and stores only its SHA-256 digest", async () => {
  const { service, state } = setup();
  const result = await service.login({ email: " PERSON@example.com ", password: "correct-password" });
  assert.ok(result);
  assert.match(result.sessionToken, /^[A-Za-z0-9_-]{43}$/);
  assert.equal(result.expiresAt, now + ACCOUNT_SESSION_TTL_SECONDS);
  assert.equal(result.account.subject, subject);
  assert.equal(state.sessions.size, 1);
  assert.equal([...state.sessions.keys()][0] === result.sessionToken, false);
});

test("unknown email uses the dummy hash and returns the same failure shape", async () => {
  const { service, calls } = setup();
  assert.equal(await service.login({ email: "missing@example.com", password: "any-password" }), null);
  assert.equal(calls.verify.length, 1);
  assert.equal(calls.verify[0].hash, dummyHash);
});

test("wrong password, unverified, pending and disabled accounts cannot sign in", async () => {
  assert.equal(await setup({ passwordMatches: false }).service.login({
    email: "person@example.com", password: "wrong-password"
  }), null);
  assert.equal(await setup({ verifiedAt: null }).service.login({
    email: "person@example.com", password: "correct-password"
  }), null);
  assert.equal(await setup({ status: "pending_verification" }).service.login({
    email: "person@example.com", password: "correct-password"
  }), null);
  assert.equal(await setup({ status: "disabled" }).service.login({
    email: "person@example.com", password: "correct-password"
  }), null);
});

test("session authenticates only while active and logout revokes it", async () => {
  const { service } = setup();
  const login = await service.login({ email: "person@example.com", password: "correct-password" });
  assert.deepEqual(await service.authenticate(login.sessionToken), {
    subject,
    email: "person@example.com",
    sessionExpiresAt: now + ACCOUNT_SESSION_TTL_SECONDS
  });
  assert.equal(await service.logout(login.sessionToken), true);
  assert.equal(await service.authenticate(login.sessionToken), null);
  assert.equal(await service.logout(login.sessionToken), false);
});

test("malformed session secrets fail closed", async () => {
  const { service } = setup();
  assert.equal(await service.authenticate("not-a-session"), null);
  assert.equal(await service.logout("not-a-session"), false);
});

test("service requires repositories, a verifier, a dummy hash and Web Crypto", () => {
  assert.throws(() => createAccountAuthenticationService({}), TypeError);
});
