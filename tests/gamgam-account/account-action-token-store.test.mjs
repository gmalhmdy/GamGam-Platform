import test from "node:test";
import assert from "node:assert/strict";
import {
  AccountActionTokenStoreError,
  createAccountActionTokenRecord,
  createInMemoryAccountActionTokenStore
} from "../../apps/gamgam-account/server/account-action-token-store.mjs";

const now = 1_800_000_000;
const subject = "user_opaque_subject_001";
const verificationHash = "A".repeat(43);
const resetHash = "B".repeat(43);

function token(tokenHash, purpose, ttlSeconds, overrides = {}) {
  return createAccountActionTokenRecord({
    tokenHash,
    subject,
    purpose,
    createdAt: now,
    expiresAt: now + ttlSeconds,
    ...overrides
  });
}

test("creates purpose-bound records with only token digests", () => {
  const verification = token(verificationHash, "email_verification", 24 * 60 * 60);
  const reset = token(resetHash, "password_reset", 30 * 60);
  assert.equal(verification.consumedAt, null);
  assert.equal(reset.purpose, "password_reset");
  assert.throws(() => createAccountActionTokenRecord({
    tokenHash: "raw-email-token",
    subject,
    purpose: "email_verification",
    createdAt: now,
    expiresAt: now + 60
  }), TypeError);
});

test("enforces purpose-specific maximum lifetimes", () => {
  assert.throws(
    () => token(verificationHash, "email_verification", 24 * 60 * 60 + 1),
    RangeError
  );
  assert.throws(
    () => token(resetHash, "password_reset", 30 * 60 + 1),
    RangeError
  );
  assert.throws(
    () => token(resetHash, "unknown_action", 60),
    TypeError
  );
});

test("rejects malformed timestamps and already-consumed records", () => {
  assert.throws(
    () => token(verificationHash, "email_verification", 60, { expiresAt: Number.NaN }),
    RangeError
  );
  assert.throws(
    () => token(verificationHash, "email_verification", 60, { consumedAt: now - 1 }),
    TypeError
  );
});

test("creates tokens once and rejects duplicate, expired, or future records", async () => {
  const store = createInMemoryAccountActionTokenStore();
  await store.create(token(verificationHash, "email_verification", 3600), now);
  await assert.rejects(
    store.create(token(verificationHash, "email_verification", 3600), now),
    (error) => error instanceof AccountActionTokenStoreError && error.code === "DUPLICATE_TOKEN"
  );
  await assert.rejects(
    store.create(token(resetHash, "password_reset", 60), now + 60),
    (error) => error instanceof AccountActionTokenStoreError && error.code === "INACTIVE_TOKEN"
  );
  await assert.rejects(
    store.create(token(resetHash, "password_reset", 60, { createdAt: now + 1, expiresAt: now + 61 }), now),
    (error) => error instanceof AccountActionTokenStoreError && error.code === "INACTIVE_TOKEN"
  );
});

test("consumes a matching token once and rejects replay", async () => {
  const store = createInMemoryAccountActionTokenStore();
  await store.create(token(verificationHash, "email_verification", 3600), now);
  const args = {
    tokenHash: verificationHash,
    subject,
    purpose: "email_verification",
    now: now + 10
  };
  const consumed = await store.consume(args);
  assert.equal(consumed.consumedAt, now + 10);
  assert.equal(await store.consume(args), null);
});

test("rejects wrong account, wrong purpose, not-yet-valid, and expired tokens", async () => {
  const store = createInMemoryAccountActionTokenStore();
  await store.create(token(verificationHash, "email_verification", 3600), now);
  assert.equal(await store.consume({
    tokenHash: verificationHash,
    subject: "other_opaque_subject_002",
    purpose: "email_verification",
    now: now + 1
  }), null);
  assert.equal(await store.consume({
    tokenHash: verificationHash,
    subject,
    purpose: "password_reset",
    now: now + 1
  }), null);
  assert.equal(await store.consume({
    tokenHash: verificationHash,
    subject,
    purpose: "email_verification",
    now: now - 1
  }), null);
  assert.equal(await store.consume({
    tokenHash: verificationHash,
    subject,
    purpose: "email_verification",
    now: now + 3600
  }), null);
});

test("concurrent consume attempts have exactly one winner", async () => {
  const store = createInMemoryAccountActionTokenStore();
  await store.create(token(resetHash, "password_reset", 30 * 60), now);
  const args = {
    tokenHash: resetHash,
    subject,
    purpose: "password_reset",
    now: now + 5
  };
  const results = await Promise.all([
    store.consume(args),
    store.consume(args)
  ]);
  assert.equal(results.filter(Boolean).length, 1);
});
