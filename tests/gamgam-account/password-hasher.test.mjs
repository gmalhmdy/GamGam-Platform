import test from "node:test";
import assert from "node:assert/strict";
import {
  hashPassword,
  verifyPassword,
  PASSWORD_HASH_ALGORITHM,
  PASSWORD_HASH_ITERATIONS
} from "../../apps/gamgam-account/server/password-hasher.mjs";

test("hashes with versioned PBKDF2-SHA-256 and a unique random salt", async () => {
  const first = await hashPassword("correct horse battery staple");
  const second = await hashPassword("correct horse battery staple");
  assert.match(first, /^\$pbkdf2-sha256\$v=1\$i=600000\$[A-Za-z0-9_-]{22}\$[A-Za-z0-9_-]{43}$/);
  assert.notEqual(first, second);
  assert.equal(PASSWORD_HASH_ALGORITHM, "pbkdf2-sha256");
  assert.equal(PASSWORD_HASH_ITERATIONS, 600000);
  assert.equal(await verifyPassword("correct horse battery staple", first), true);
  assert.equal(await verifyPassword("wrong password", first), false);
});

test("verifies a deterministic PBKDF2-HMAC-SHA-256 reference vector", async () => {
  const vector = "$pbkdf2-sha256$v=1$i=600000$AAECAwQFBgcICQoLDA0ODw$WrSOul50FjVXeQz6og5bY_perbBeG2RikoiUptO9uAU";
  assert.equal(await verifyPassword("some password", vector), true);
});

test("rejects malformed hashes and unsafe work factors without deriving", async () => {
  const valid = "$pbkdf2-sha256$v=1$i=600000$MDEyMzQ1Njc4OWFiY2RlZg$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";
  assert.equal(await verifyPassword("some password", ""), false);
  assert.equal(await verifyPassword("some password", valid.replace("i=600000", "i=1")), false);
  assert.equal(await verifyPassword("some password", valid.replace("i=600000", "i=1200001")), false);
  assert.equal(await verifyPassword("some password", valid.replace("$v=1$", "$v=2$")), false);
  assert.equal(await verifyPassword("some password", valid.replace("$MDE", "$!DE")), false);
  assert.equal(await verifyPassword("some password", valid.replace("$AAAAAAAA", "$AAAA")), false);
});

test("rejects empty, non-string, and oversized passwords", async () => {
  await assert.rejects(hashPassword(""), RangeError);
  await assert.rejects(hashPassword("x".repeat(1025)), RangeError);
  await assert.rejects(hashPassword(null), TypeError);
  await assert.rejects(verifyPassword("", "$pbkdf2-sha256$v=1$i=600000$MDEyMzQ1Njc4OWFiY2RlZg$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"), RangeError);
});

test("dummy credential is a valid-cost PBKDF2 hash and never authenticates", async () => {
  const { DUMMY_PASSWORD_HASH } = await import("../../apps/gamgam-account/server/password-hasher.mjs");
  assert.match(DUMMY_PASSWORD_HASH, /^\$pbkdf2-sha256\$v=1\$i=600000\$[A-Za-z0-9_-]{22}\$[A-Za-z0-9_-]{43}$/);
  assert.equal(await verifyPassword("any supplied password", DUMMY_PASSWORD_HASH), false);
});
