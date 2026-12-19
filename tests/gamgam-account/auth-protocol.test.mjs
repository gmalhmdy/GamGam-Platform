import test from "node:test";
import assert from "node:assert/strict";
import { webcrypto } from "node:crypto";
import {
  AccountProtocolError,
  createPkcePair,
  createRandomToken,
  isSecureRegisteredRedirectUri,
  validateAuthorizationRequest,
  verifyPkceChallenge
} from "../../apps/gamgam-account/server/auth-protocol.mjs";

const cryptoImpl = webcrypto;
const redirectUri = "https://gmalhmdy.github.io/gamgam-ai/auth/callback";
const clients = {
  "gamgam-ai": { redirectUris: [redirectUri] }
};

test("creates high-entropy URL-safe state and PKCE verifier values", () => {
  const first = createRandomToken({ cryptoImpl });
  const second = createRandomToken({ cryptoImpl });
  assert.match(first, /^[A-Za-z0-9_-]{43}$/);
  assert.notEqual(first, second);
});

test("creates and verifies an S256 PKCE pair", async () => {
  const pair = await createPkcePair({ cryptoImpl });
  assert.equal(pair.method, "S256");
  assert.match(pair.verifier, /^[A-Za-z0-9._~-]{43,128}$/);
  assert.match(pair.challenge, /^[A-Za-z0-9_-]{43}$/);
  assert.equal(await verifyPkceChallenge({ verifier: pair.verifier, challenge: pair.challenge, cryptoImpl }), true);
  assert.equal(await verifyPkceChallenge({ verifier: "A".repeat(43), challenge: pair.challenge, cryptoImpl }), false);
  assert.equal(await verifyPkceChallenge({ verifier: "short", challenge: pair.challenge, cryptoImpl }), false);
});

test("requires exact registered redirect URIs over HTTPS (or loopback HTTP for development)", () => {
  assert.equal(isSecureRegisteredRedirectUri(redirectUri, [redirectUri]), true);
  assert.equal(isSecureRegisteredRedirectUri(redirectUri + "/", [redirectUri]), false);
  assert.equal(isSecureRegisteredRedirectUri("https://evil.example/callback", [redirectUri]), false);
  assert.equal(isSecureRegisteredRedirectUri("http://gmalhmdy.github.io/callback", ["http://gmalhmdy.github.io/callback"]), false);
  assert.equal(isSecureRegisteredRedirectUri("http://localhost:3000/callback", ["http://localhost:3000/callback"]), true);
  assert.equal(isSecureRegisteredRedirectUri("https://user:pass@example.com/callback", ["https://user:pass@example.com/callback"]), false);
  assert.equal(isSecureRegisteredRedirectUri("https://example.com/callback#token", ["https://example.com/callback#token"]), false);
});

test("validates a registered authorization-code request with S256 and state", async () => {
  const pair = await createPkcePair({ cryptoImpl });
  const state = createRandomToken({ cryptoImpl });
  const request = validateAuthorizationRequest({
    response_type: "code",
    client_id: "gamgam-ai",
    redirect_uri: redirectUri,
    state,
    code_challenge: pair.challenge,
    code_challenge_method: "S256"
  }, clients);
  assert.deepEqual(request, {
    responseType: "code",
    clientId: "gamgam-ai",
    redirectUri,
    state,
    codeChallenge: pair.challenge,
    codeChallengeMethod: "S256"
  });
  assert.equal(Object.isFrozen(request), true);
});

test("rejects unknown clients, unregistered redirects, missing state, and non-S256 challenges", () => {
  const base = {
    response_type: "code",
    client_id: "gamgam-ai",
    redirect_uri: redirectUri,
    state: "A".repeat(43),
    code_challenge: "B".repeat(43),
    code_challenge_method: "S256"
  };
  const cases = [
    [{ ...base, client_id: "unknown" }, "UNKNOWN_CLIENT"],
    [{ ...base, redirect_uri: "https://attacker.example/callback" }, "INVALID_REDIRECT_URI"],
    [{ ...base, state: "" }, "INVALID_STATE"],
    [{ ...base, code_challenge_method: "plain" }, "INVALID_PKCE"],
    [{ ...base, response_type: "token" }, "UNSUPPORTED_RESPONSE_TYPE"]
  ];
  for (const [request, code] of cases) {
    assert.throws(
      () => validateAuthorizationRequest(request, clients),
      (error) => error instanceof AccountProtocolError && error.code === code
    );
  }
});
