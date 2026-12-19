import test from "node:test";
import assert from "node:assert/strict";
import {
  AccountStoreError,
  createAccountRecord,
  createInMemoryAccountStore,
  normalizeAccountEmail
} from "../../apps/gamgam-account/server/account-record-store.mjs";

const base = {
  subject: "user_opaque_subject_001",
  email: "  User@Example.com ",
  createdAt: 1_800_000_000
};

test("normalizes email without provider-specific rewriting", () => {
  assert.equal(normalizeAccountEmail(base.email), "user@example.com");
  assert.equal(normalizeAccountEmail("First.Last+tag@gmail.com"), "first.last+tag@gmail.com");
  assert.throws(() => normalizeAccountEmail("not-an-email"), TypeError);
});

test("creates pending accounts and requires verification before activation", () => {
  const record = createAccountRecord(base);
  assert.equal(record.email, "user@example.com");
  assert.equal(record.status, "pending_verification");
  assert.equal(record.emailVerifiedAt, null);
  assert.throws(() => createAccountRecord({ ...base, status: "active" }), TypeError);
  const active = createAccountRecord({
    ...base, status: "active", emailVerifiedAt: base.createdAt + 5
  });
  assert.equal(active.status, "active");
});

test("rejects malformed identity, status, and timestamps", () => {
  assert.throws(() => createAccountRecord({ ...base, subject: "123" }), TypeError);
  assert.throws(() => createAccountRecord({ ...base, status: "admin" }), TypeError);
  assert.throws(() => createAccountRecord({ ...base, updatedAt: base.createdAt - 1 }), TypeError);
  assert.throws(() => createAccountRecord({ ...base, emailVerifiedAt: -1 }), TypeError);
});

test("stores accounts with unique normalized email and opaque subject", async () => {
  const store = createInMemoryAccountStore();
  const first = createAccountRecord(base);
  await store.createUniqueEmail(first);
  assert.equal((await store.findByEmail("USER@example.com")).subject, first.subject);
  assert.equal((await store.findBySubject(first.subject)).email, "user@example.com");

  await assert.rejects(
    store.createUniqueEmail(createAccountRecord({
      ...base, subject: "user_opaque_subject_002", email: "user@example.com"
    })),
    (error) => error instanceof AccountStoreError && error.code === "EMAIL_ALREADY_REGISTERED"
  );
  await assert.rejects(
    store.createUniqueEmail(first),
    (error) => error instanceof AccountStoreError && error.code === "DUPLICATE_SUBJECT"
  );
});

test("concurrent duplicate registrations have only one winner in the test adapter", async () => {
  const store = createInMemoryAccountStore();
  const records = [
    createAccountRecord(base),
    createAccountRecord({ ...base, subject: "user_opaque_subject_002", email: "USER@example.com" })
  ];
  const results = await Promise.allSettled(records.map((record) => store.createUniqueEmail(record)));
  assert.equal(results.filter((result) => result.status === "fulfilled").length, 1);
  assert.equal(results.filter((result) => result.status === "rejected").length, 1);
});
