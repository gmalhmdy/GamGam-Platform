import test from "node:test";
import assert from "node:assert/strict";
import {
  AccountActionError,
  createAccountActionService
} from "../../apps/gamgam-account/server/account-action-service.mjs";

const now = 1_800_000_000;
const subject = "user_opaque_subject_001";
const tokenHash = "A".repeat(43);

function createRepository({ status = "pending_verification", tokenValid = true } = {}) {
  const state = { status, tokenValid, emailVerifiedAt: null, credential: null };
  return {
    state,
    async verifyEmailAndConsumeToken(input) {
      if (!state.tokenValid || input.purpose !== "email_verification" ||
          input.subject !== subject || input.now < now || state.status !== "pending_verification") {
        return null;
      }
      // Simulates a single database transaction: all state changes occur together.
      state.tokenValid = false;
      state.status = "active";
      state.emailVerifiedAt = input.now;
      return { subject, status: state.status, emailVerifiedAt: state.emailVerifiedAt };
    },
    async resetPasswordAndConsumeToken(input) {
      if (!state.tokenValid || input.purpose !== "password_reset" ||
          input.subject !== subject || input.now < now || state.status !== "active") {
        return null;
      }
      state.tokenValid = false;
      state.credential = input.passwordCredential;
      return { subject, credentialUpdated: true };
    }
  };
}

test("verification consumes its token and activates a pending account atomically", async () => {
  const repository = createRepository();
  const service = createAccountActionService({ repository });
  const result = await service.verifyEmail({ tokenHash, subject, now: now + 10 });
  assert.equal(result.status, "active");
  assert.equal(repository.state.emailVerifiedAt, now + 10);
  assert.equal(repository.state.tokenValid, false);
  assert.equal(await service.verifyEmail({ tokenHash, subject, now: now + 11 }), null);
});

test("verification rejects disabled or already active accounts without consuming token", async () => {
  for (const status of ["disabled", "active"]) {
    const repository = createRepository({ status });
    const service = createAccountActionService({ repository });
    assert.equal(await service.verifyEmail({ tokenHash, subject, now: now + 1 }), null);
    assert.equal(repository.state.tokenValid, true);
  }
});

test("password reset passes only a hash credential to the atomic repository operation", async () => {
  const repository = createRepository({ status: "active" });
  const service = createAccountActionService({ repository });
  const passwordCredential = {
    algorithm: "adapter-defined-reviewed-algorithm",
    hash: "h".repeat(60)
  };
  const result = await service.resetPassword({
    tokenHash, subject, passwordCredential, now: now + 20
  });
  assert.equal(result.credentialUpdated, true);
  assert.deepEqual(repository.state.credential, passwordCredential);
  assert.equal(repository.state.tokenValid, false);
});

test("password reset rejects plaintext and malformed credentials before repository access", async () => {
  const repository = createRepository({ status: "active" });
  const service = createAccountActionService({ repository });
  await assert.rejects(
    service.resetPassword({
      tokenHash, subject, passwordCredential: { password: "plaintext-password" }, now
    }),
    TypeError
  );
  assert.equal(repository.state.tokenValid, true);
  assert.equal(repository.state.credential, null);
});

test("wrong account state or consumed token cannot complete password reset", async () => {
  const repository = createRepository({ status: "pending_verification" });
  const service = createAccountActionService({ repository });
  assert.equal(await service.resetPassword({
    tokenHash, subject,
    passwordCredential: { algorithm: "reviewed", hash: "h".repeat(60) },
    now: now + 1
  }), null);
  assert.equal(repository.state.tokenValid, true);
});

test("requires transaction-capable repository methods", () => {
  assert.throws(() => createAccountActionService({ repository: {} }), TypeError);
});
