import test from "node:test";
import assert from "node:assert/strict";
import {
  AuthorizationCodeStoreError,
  createAuthorizationCodeRecord,
  createInMemoryAuthorizationCodeStore,
  redeemAuthorizationCode
} from "../../apps/gamgam-account/server/authorization-code-store.mjs";

const base = {
  codeHash: "A".repeat(43),
  clientId: "gamgam-ai",
  redirectUri: "https://gmalhmdy.github.io/gamgam-ai/auth/callback",
  codeChallenge: "B".repeat(43),
  subject: "user_opaque_123",
  now: 1_800_000_000
};

test("creates short-lived authorization code records with a maximum 120-second lifetime", () => {
  const record = createAuthorizationCodeRecord(base);
  assert.equal(record.expiresAt, base.now + 120);
  assert.equal(record.consumedAt, null);
  assert.throws(() => createAuthorizationCodeRecord({ ...base, ttlSeconds: 121 }), RangeError);
  assert.throws(() => createAuthorizationCodeRecord({ ...base, ttlSeconds: 0 }), RangeError);
});

test("rejects duplicate authorization-code hashes", async () => {
  const store = createInMemoryAuthorizationCodeStore();
  await store.create(createAuthorizationCodeRecord(base));
  await assert.rejects(
    store.create(createAuthorizationCodeRecord(base)),
    (error) => error instanceof AuthorizationCodeStoreError && error.code === "DUPLICATE_CODE"
  );
});

test("redeems a valid code once and rejects replay", async () => {
  const store = createInMemoryAuthorizationCodeStore();
  await store.create(createAuthorizationCodeRecord(base));
  const verifyPkce = async ({ verifier, challenge }) => verifier === "valid-verifier" && challenge === base.codeChallenge;
  const args = {
    store,
    codeHash: base.codeHash,
    clientId: base.clientId,
    redirectUri: base.redirectUri,
    verifier: "valid-verifier",
    now: base.now + 10,
    verifyPkce
  };
  const redeemed = await redeemAuthorizationCode(args);
  assert.equal(redeemed.subject, base.subject);
  assert.equal(redeemed.consumedAt, base.now + 10);
  assert.equal(await redeemAuthorizationCode(args), null);
});

test("does not consume a code for a wrong verifier or wrong client/redirect", async () => {
  const store = createInMemoryAuthorizationCodeStore();
  await store.create(createAuthorizationCodeRecord(base));
  const verifyPkce = async ({ verifier, challenge }) => verifier === "valid-verifier" && challenge === base.codeChallenge;
  const args = {
    store, codeHash: base.codeHash, clientId: base.clientId,
    redirectUri: base.redirectUri, verifier: "wrong",
    now: base.now + 1, verifyPkce
  };
  assert.equal(await redeemAuthorizationCode(args), null);
  assert.equal((await store.find(base.codeHash)).consumedAt, null);
  assert.equal(await redeemAuthorizationCode({ ...args, verifier: "valid-verifier", clientId: "other" }), null);
  assert.equal(await redeemAuthorizationCode({ ...args, verifier: "valid-verifier", redirectUri: "https://evil.example/cb" }), null);
  assert.equal((await store.find(base.codeHash)).consumedAt, null);
});

test("rejects expired codes", async () => {
  const store = createInMemoryAuthorizationCodeStore();
  await store.create(createAuthorizationCodeRecord({ ...base, ttlSeconds: 30 }));
  const result = await redeemAuthorizationCode({
    store, codeHash: base.codeHash, clientId: base.clientId,
    redirectUri: base.redirectUri, verifier: "valid-verifier",
    now: base.now + 30,
    verifyPkce: async () => true
  });
  assert.equal(result, null);
  assert.equal((await store.find(base.codeHash)).consumedAt, null);
});

test("store consume operation enforces atomic bindings and one-time use", async () => {
  const store = createInMemoryAuthorizationCodeStore();
  await store.create(createAuthorizationCodeRecord(base));
  const args = {
    codeHash: base.codeHash, clientId: base.clientId,
    redirectUri: base.redirectUri, codeChallenge: base.codeChallenge,
    now: base.now + 1
  };
  const [first, second] = await Promise.all([
    store.consumeAuthorizationCode(args),
    store.consumeAuthorizationCode(args)
  ]);
  assert.equal([first, second].filter(Boolean).length, 1);
});

test("rejects authorization codes created in the future", async () => {
  const store = createInMemoryAuthorizationCodeStore();
  const future = createAuthorizationCodeRecord({ ...base, now: base.now + 60 });
  await store.create(future);
  const verifyPkce = async () => true;
  assert.equal(await redeemAuthorizationCode({
    store, codeHash: future.codeHash, clientId: future.clientId,
    redirectUri: future.redirectUri, verifier: "valid-verifier",
    now: base.now, verifyPkce
  }), null);
  assert.equal(await store.consumeAuthorizationCode({
    codeHash: future.codeHash, clientId: future.clientId,
    redirectUri: future.redirectUri, codeChallenge: future.codeChallenge,
    now: base.now
  }), null);
  assert.equal((await store.find(future.codeHash)).consumedAt, null);
});
