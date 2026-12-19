import test from "node:test";
import assert from "node:assert/strict";
import {
  SessionStoreError,
  createSessionRecord,
  createInMemorySessionStore
} from "../../apps/gamgam-account/server/session-record-store.mjs";

const now = 1_800_000_000;
const subject = "user_opaque_subject_001";
const firstHash = "A".repeat(43);
const secondHash = "B".repeat(43);

function record(sessionHash = firstHash, overrides = {}) {
  return createSessionRecord({
    sessionHash,
    subject,
    createdAt: now,
    expiresAt: now + 3600,
    ...overrides
  });
}

test("creates a session record with only a token hash and bounded expiry", () => {
  const value = record();
  assert.equal(value.sessionHash, firstHash);
  assert.equal(value.subject, subject);
  assert.equal(value.revokedAt, null);
  assert.throws(() => record("raw-session-token"), TypeError);
  assert.throws(() => record(firstHash, { expiresAt: now + 31 * 24 * 60 * 60 }), RangeError);
});

test("rejects duplicate, expired, and already-revoked session creation", async () => {
  const store = createInMemorySessionStore();
  await store.create(record(), now);
  await assert.rejects(store.create(record(), now), (error) =>
    error instanceof SessionStoreError && error.code === "DUPLICATE_SESSION");
  await assert.rejects(store.create(record(secondHash), now + 3600), (error) =>
    error instanceof SessionStoreError && error.code === "INACTIVE_SESSION");
  await assert.rejects(
    store.create(record(secondHash, { revokedAt: now + 1 }), now),
    (error) => error instanceof SessionStoreError && error.code === "INACTIVE_SESSION"
  );
});

test("repository create revalidates forged records and rejects future or invalid timestamps", async () => {
  const store = createInMemorySessionStore();
  await assert.rejects(
    store.create({ ...record(), expiresAt: Number.NaN }, now),
    RangeError
  );
  await assert.rejects(
    store.create({ ...record(), expiresAt: now + 31 * 24 * 60 * 60 }, now),
    RangeError
  );
  await assert.rejects(
    store.create({ ...record(), createdAt: now + 1, expiresAt: now + 3600 }, now),
    (error) => error instanceof SessionStoreError && error.code === "INACTIVE_SESSION"
  );
});

test("find returns only active, currently valid, unexpired sessions", async () => {
  const store = createInMemorySessionStore();
  await store.create(record(), now);
  assert.equal(await store.find(firstHash, now - 1), null);
  assert.equal((await store.find(firstHash, now + 1)).subject, subject);
  assert.equal(await store.find(firstHash, now + 3600), null);
  assert.equal(await store.find("Z".repeat(43), now), null);
});

test("revocation immediately prevents further session lookup", async () => {
  const store = createInMemorySessionStore();
  await store.create(record(), now);
  assert.equal(await store.revoke(firstHash, now - 1), null);
  const revoked = await store.revoke(firstHash, now + 10);
  assert.equal(revoked.revokedAt, now + 10);
  assert.equal(await store.find(firstHash, now + 11), null);
  assert.equal(await store.revoke(firstHash, now + 12), null);
});

test("rotation revokes the old session and creates a same-account replacement", async () => {
  const store = createInMemorySessionStore();
  await store.create(record(), now);
  const replacement = record(secondHash, {
    createdAt: now + 20,
    expiresAt: now + 3600
  });
  const rotated = await store.rotate({
    currentSessionHash: firstHash,
    replacement,
    now: now + 20
  });
  assert.equal(rotated.sessionHash, secondHash);
  assert.equal(await store.find(firstHash, now + 21), null);
  assert.equal((await store.find(secondHash, now + 21)).subject, subject);
});

test("rotation rejects forged timestamps, account changes, and reuse of the old session", async () => {
  const store = createInMemorySessionStore();
  await store.create(record(), now);
  const replacement = record(secondHash, {
    createdAt: now + 20,
    expiresAt: now + 3600
  });
  await assert.rejects(
    store.rotate({
      currentSessionHash: firstHash,
      replacement: { ...replacement, subject: "other_opaque_subject_002" },
      now: now + 20
    }),
    (error) => error instanceof SessionStoreError && error.code === "INVALID_ROTATION"
  );
  await assert.rejects(
    store.rotate({
      currentSessionHash: firstHash,
      replacement: { ...replacement, expiresAt: Number.NaN },
      now: now + 20
    }),
    RangeError
  );
  await assert.rejects(
    store.rotate({
      currentSessionHash: firstHash,
      replacement: { ...replacement, expiresAt: now + 31 * 24 * 60 * 60 },
      now: now + 20
    }),
    RangeError
  );
  const results = await Promise.all([
    store.rotate({ currentSessionHash: firstHash, replacement, now: now + 20 }),
    store.rotate({
      currentSessionHash: firstHash,
      replacement: record("C".repeat(43), { createdAt: now + 20, expiresAt: now + 3600 }),
      now: now + 20
    })
  ]);
  assert.equal(results.filter(Boolean).length, 1);
});
