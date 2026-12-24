/**
 * GAMGAM Account password credential adapter.
 *
 * Interim production-compatible baseline: PBKDF2-HMAC-SHA-256 via Web Crypto.
 * This is deliberately not labelled Argon2id. Re-evaluate a vetted Argon2id
 * implementation before enabling public authentication.
 */
const ALGORITHM = "pbkdf2-sha256";
const VERSION = 1;
const ITERATIONS = 600_000;
const MIN_ITERATIONS = 600_000;
const MAX_ITERATIONS = 1_200_000;
const SALT_BYTES = 16;
const DERIVED_BYTES = 32;
const MAX_PASSWORD_BYTES = 1024;
const encoder = new TextEncoder();

function cryptoProvider() {
  const provider = globalThis.crypto;
  if (!provider?.subtle || typeof provider.getRandomValues !== "function") {
    throw new Error("Web Crypto is required for password hashing.");
  }
  return provider;
}

function toBase64Url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromBase64Url(value) {
  if (typeof value !== "string" || !/^[A-Za-z0-9_-]+$/.test(value)) return null;
  try {
    const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
    const binary = atob(base64 + "=".repeat((4 - base64.length % 4) % 4));
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    return toBase64Url(bytes) === value ? bytes : null;
  } catch {
    return null;
  }
}

function passwordBytes(password) {
  if (typeof password !== "string") throw new TypeError("Password must be a string.");
  const bytes = encoder.encode(password);
  if (bytes.length === 0 || bytes.length > MAX_PASSWORD_BYTES) {
    throw new RangeError("Password byte length is outside the allowed range.");
  }
  return bytes;
}

async function derive(password, salt, iterations) {
  const key = await cryptoProvider().subtle.importKey(
    "raw", password, "PBKDF2", false, ["deriveBits"]
  );
  return new Uint8Array(await cryptoProvider().subtle.deriveBits({
    name: "PBKDF2",
    hash: "SHA-256",
    salt,
    iterations
  }, key, DERIVED_BYTES * 8));
}

function constantTimeEqual(left, right) {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) {
    difference |= left[index] ^ right[index];
  }
  return difference === 0;
}

/**
 * Returns a versioned, self-describing password hash. Never returns plaintext.
 */
export async function hashPassword(password) {
  const bytes = passwordBytes(password);
  const salt = cryptoProvider().getRandomValues(new Uint8Array(SALT_BYTES));
  const digest = await derive(bytes, salt, ITERATIONS);
  return [
    "",
    ALGORITHM,
    `v=${VERSION}`,
    `i=${ITERATIONS}`,
    toBase64Url(salt),
    toBase64Url(digest)
  ].join("$");
}

/**
 * Invalid/malformed credentials fail closed. Unexpected Web Crypto failures
 * propagate so infrastructure faults are not mistaken for wrong passwords.
 */
export async function verifyPassword(password, encodedHash) {
  if (typeof encodedHash !== "string" || encodedHash.length > 256) return false;
  const parts = encodedHash.split("$");
  if (parts.length !== 6 || parts[0] !== "" || parts[1] !== ALGORITHM ||
      parts[2] !== `v=${VERSION}`) return false;

  const iterationText = parts[3];
  if (!/^i=(0|[1-9][0-9]*)$/.test(iterationText)) return false;
  const iterations = Number(iterationText.slice(2));
  if (!Number.isSafeInteger(iterations) ||
      iterations < MIN_ITERATIONS || iterations > MAX_ITERATIONS) return false;

  const salt = fromBase64Url(parts[4]);
  const expected = fromBase64Url(parts[5]);
  if (!salt || salt.length !== SALT_BYTES ||
      !expected || expected.length !== DERIVED_BYTES) return false;

  const bytes = passwordBytes(password);
  const actual = await derive(bytes, salt, iterations);
  return constantTimeEqual(actual, expected);
}

export const PASSWORD_HASH_ALGORITHM = ALGORITHM;
export const PASSWORD_HASH_ITERATIONS = ITERATIONS;

/**
 * Public, precomputed dummy credential used for unknown-email login checks.
 * It is structurally valid so verifyPassword performs the same PBKDF2 work
 * as it does for a real credential. Its zero digest is not a usable password
 * hash and must never be stored on an account.
 */
export const DUMMY_PASSWORD_HASH =
  "$pbkdf2-sha256$v=1$i=600000$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";
