import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { DatabaseSync } from "node:sqlite";
import { createD1AccountRepositories } from "../../apps/gamgam-account/server/d1-account-repositories.mjs";

function createD1TestBinding(database) {
  return {
    prepare(sql) {
      return {
        bind(...values) {
          return {
            async first() { return database.prepare(sql).get(...values) ?? null; },
            async all() { return { results: database.prepare(sql).all(...values) }; },
            async run() {
              const result = database.prepare(sql).run(...values);
              return { success: true, meta: { changes: Number(result.changes) } };
            },
            sql,
            values
          };
        }
      };
    },
    async batch(statements) {
      database.exec("BEGIN");
      try {
        const results = statements.map((statement) => {
          const result = database.prepare(statement.sql).run(...statement.values);
          return { success: true, meta: { changes: Number(result.changes) } };
        });
        database.exec("COMMIT");
        return results;
      } catch (error) {
        database.exec("ROLLBACK");
        throw error;
      }
    }
  };
}

test("D1 repositories persist accounts, credentials, sessions and single-use tokens", async () => {
  const database = new DatabaseSync(":memory:");
  try {
    const migration = await readFile(
      new URL("../../apps/gamgam-account/migrations/0001_identity.sql", import.meta.url),
      "utf8"
    );
    const replayGuardMigration = await readFile(
      new URL("../../apps/gamgam-account/migrations/0002_action_token_consumption_id.sql", import.meta.url),
      "utf8"
    );
    database.exec("PRAGMA foreign_keys = ON;");
    database.exec(migration);
    database.exec(replayGuardMigration);
    const repositories = createD1AccountRepositories(createD1TestBinding(database));
    const now = 1_800_000_000;
    const subject = "user_opaque_123456";
    const emailAccount = {
      subject, email: "Person@Example.com", emailVerifiedAt: null,
      status: "pending_verification", createdAt: now - 20, updatedAt: now - 20
    };

    const created = await repositories.accounts.createUniqueEmail(emailAccount);
    assert.equal(created.email, "person@example.com");
    assert.equal((await repositories.accounts.findByEmail("PERSON@example.com")).subject, subject);
    await assert.rejects(
      repositories.accounts.createUniqueEmail({ ...emailAccount, subject: "user_opaque_654321" }),
      /UNIQUE/
    );

    assert.equal(await repositories.credentials.create({
      subject, hash: "argon2id$test-only-hash-value", algorithm: "argon2id", now
    }), true);

    const oldSessionHashes = ["J".repeat(43), "K".repeat(43)];
    for (const sessionHash of oldSessionHashes) {
      assert.equal((await repositories.sessions.create({
        sessionHash, subject, createdAt: now, expiresAt: now + 86400, revokedAt: null
      }, now)).subject, subject);
    }

    const emailTokenHash = "A".repeat(43);
    assert.equal(await repositories.actionTokens.create({
      tokenHash: emailTokenHash, subject, purpose: "email_verification",
      createdAt: now - 5, expiresAt: now + 3600, consumedAt: null
    }, now), true);
    const verified = await repositories.verifyEmailAndConsumeToken({
      tokenHash: emailTokenHash, subject, purpose: "email_verification", now
    });
    assert.equal(verified.status, "active");
    assert.equal(verified.emailVerifiedAt, now);
    assert.equal(await repositories.verifyEmailAndConsumeToken({
      tokenHash: emailTokenHash, subject, purpose: "email_verification", now: now + 1
    }), null);

    const resetTokenHash = "B".repeat(43);
    await repositories.actionTokens.create({
      tokenHash: resetTokenHash, subject, purpose: "password_reset",
      createdAt: now, expiresAt: now + 600, consumedAt: null
    }, now);
    assert.deepEqual(await repositories.resetPasswordAndConsumeToken({
      tokenHash: resetTokenHash, subject, purpose: "password_reset",
      passwordCredential: { hash: "argon2id$new-test-hash-value", algorithm: "argon2id" },
      now: now + 1
    }), { subject, credentialUpdatedAt: now + 1 });
    assert.equal((await repositories.credentials.findBySubject(subject)).hash, "argon2id$new-test-hash-value");
    for (const sessionHash of oldSessionHashes) {
      assert.equal(await repositories.sessions.find(sessionHash, now + 1), null,
        "password reset must invalidate every previously active session");
      assert.equal(database.prepare("SELECT revoked_at FROM gamgam_sessions WHERE session_hash=?").get(sessionHash).revoked_at, now + 1);
    }
    assert.equal(await repositories.resetPasswordAndConsumeToken({
      tokenHash: resetTokenHash, subject, purpose: "password_reset",
      passwordCredential: { hash: "argon2id$replay-must-not-win", algorithm: "argon2id" },
      now: now + 1
    }), null);
    assert.equal((await repositories.credentials.findBySubject(subject)).hash, "argon2id$new-test-hash-value",
      "a consumed token must not update credentials again, even at the identical timestamp");

    const session = {
      sessionHash: "C".repeat(43), subject, createdAt: now,
      expiresAt: now + 86400, revokedAt: null
    };
    assert.equal((await repositories.sessions.create(session, now)).subject, subject);
    assert.equal((await repositories.sessions.find(session.sessionHash, now)).subject, subject);
    assert.equal((await repositories.sessions.revoke(session.sessionHash, now + 2)).revokedAt, now + 2);
    assert.equal(await repositories.sessions.find(session.sessionHash, now + 3), null);

    const rotatingSession = {
      sessionHash: "F".repeat(43), subject, createdAt: now,
      expiresAt: now + 86400, revokedAt: null
    };
    await repositories.sessions.create(rotatingSession, now);
    const rotated = await repositories.sessions.rotate({
      currentSessionHash: rotatingSession.sessionHash,
      replacement: { sessionHash: "G".repeat(43), subject, createdAt: now + 4, expiresAt: now + 86400, revokedAt: null },
      now: now + 4
    });
    assert.equal(rotated.sessionHash, "G".repeat(43));
    assert.equal(await repositories.sessions.rotate({
      currentSessionHash: rotatingSession.sessionHash,
      replacement: { sessionHash: "H".repeat(43), subject, createdAt: now + 4, expiresAt: now + 86400, revokedAt: null },
      now: now + 4
    }), null);
    assert.equal(await repositories.sessions.find("H".repeat(43), now + 4), null,
      "a same-second rotation replay must not mint another session");

    const authorizationCode = {
      codeHash: "D".repeat(43), clientId: "gamgam-ai",
      redirectUri: "https://gmalhmdy.github.io/gamgam-ai/auth/callback",
      codeChallenge: "E".repeat(43), subject,
      createdAt: now, expiresAt: now + 120, consumedAt: null
    };
    assert.equal(await repositories.authorizationCodes.create(authorizationCode), true);
    assert.equal((await repositories.authorizationCodes.consumeAuthorizationCode({
      codeHash: authorizationCode.codeHash, clientId: authorizationCode.clientId,
      redirectUri: authorizationCode.redirectUri, codeChallenge: authorizationCode.codeChallenge,
      now: now + 10
    })).subject, subject);
    assert.equal(await repositories.authorizationCodes.consumeAuthorizationCode({
      codeHash: authorizationCode.codeHash, clientId: authorizationCode.clientId,
      redirectUri: authorizationCode.redirectUri, codeChallenge: authorizationCode.codeChallenge,
      now: now + 11
    }), null);
  } finally {
    database.close();
  }
});
