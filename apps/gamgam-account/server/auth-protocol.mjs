const BASE64URL_PATTERN = /^[A-Za-z0-9_-]+$/;
const PKCE_VERIFIER_PATTERN = /^[A-Za-z0-9._~-]{43,128}$/;
const PKCE_CHALLENGE_PATTERN = /^[A-Za-z0-9_-]{43}$/;
const STATE_PATTERN = /^[A-Za-z0-9_-]{43}$/;

export class AccountProtocolError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "AccountProtocolError";
    this.code = code;
  }
}

function requireCrypto(cryptoImpl) {
  if (!cryptoImpl?.getRandomValues || !cryptoImpl?.subtle?.digest) {
    throw new TypeError("A Web Crypto implementation is required.");
  }
  return cryptoImpl;
}

function encodeBase64Url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/=/g, "").replace(/\\+/g, "-").replace(/\\//g, "_");
}

function decodeBase64Url(value) {
  if (typeof value !== "string" || !BASE64URL_PATTERN.test(value)) {
    throw new AccountProtocolError("INVALID_ENCODING", "Expected base64url data.");
  }
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
  let binary;
  try {
    binary = atob(padded);
  } catch {
    throw new AccountProtocolError("INVALID_ENCODING", "Expected base64url data.");
  }
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

export function createRandomToken({ cryptoImpl = globalThis.crypto, byteLength = 32 } = {}) {
  const crypto = requireCrypto(cryptoImpl);
  if (!Number.isInteger(byteLength) || byteLength < 32 || byteLength > 128) {
    throw new RangeError("byteLength must be an integer from 32 to 128.");
  }
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return encodeBase64Url(bytes);
}

export async function createPkcePair({ cryptoImpl = globalThis.crypto } = {}) {
  const crypto = requireCrypto(cryptoImpl);
  const verifier = createRandomToken({ cryptoImpl: crypto, byteLength: 32 });
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  return { verifier, challenge: encodeBase64Url(new Uint8Array(digest)), method: "S256" };
}

export async function verifyPkceChallenge({ verifier, challenge, cryptoImpl = globalThis.crypto } = {}) {
  const crypto = requireCrypto(cryptoImpl);
  if (typeof verifier !== "string" || !PKCE_VERIFIER_PATTERN.test(verifier)) return false;
  if (typeof challenge !== "string" || !PKCE_CHALLENGE_PATTERN.test(challenge)) return false;
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  const actual = encodeBase64Url(new Uint8Array(digest));
  return actual === challenge;
}

export function isSecureRegisteredRedirectUri(uri, registeredUris = []) {
  if (typeof uri !== "string" || !Array.isArray(registeredUris)) return false;
  let parsed;
  try {
    parsed = new URL(uri);
  } catch {
    return false;
  }
  const secureTransport = parsed.protocol === "https:" ||
    (parsed.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(parsed.hostname));
  if (!secureTransport || parsed.username || parsed.password || parsed.hash) return false;
  return registeredUris.some((registered) => registered === uri);
}

export function validateAuthorizationRequest(input, clients = {}) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new AccountProtocolError("INVALID_REQUEST", "Authorization request must be an object.");
  }

  const { response_type, client_id, redirect_uri, state, code_challenge, code_challenge_method } = input;
  if (response_type !== "code") {
    throw new AccountProtocolError("UNSUPPORTED_RESPONSE_TYPE", "Only authorization code flow is supported.");
  }
  if (typeof client_id !== "string" || !Object.hasOwn(clients, client_id)) {
    throw new AccountProtocolError("UNKNOWN_CLIENT", "The client is not registered.");
  }
  if (!isSecureRegisteredRedirectUri(redirect_uri, clients[client_id]?.redirectUris)) {
    throw new AccountProtocolError("INVALID_REDIRECT_URI", "The redirect URI is not registered exactly.");
  }
  if (typeof state !== "string" || !STATE_PATTERN.test(state)) {
    throw new AccountProtocolError("INVALID_STATE", "A valid state value is required.");
  }
  if (code_challenge_method !== "S256" || typeof code_challenge !== "string" ||
      !PKCE_CHALLENGE_PATTERN.test(code_challenge)) {
    throw new AccountProtocolError("INVALID_PKCE", "A valid S256 PKCE challenge is required.");
  }

  return Object.freeze({
    responseType: "code",
    clientId: client_id,
    redirectUri: redirect_uri,
    state,
    codeChallenge: code_challenge,
    codeChallengeMethod: "S256"
  });
}
