"use strict";

const test = require("node:test");
const { before } = require("node:test");
const assert = require("node:assert/strict");

class MemoryR2 {
  constructor() { this.objects = new Map(); }
  async put(key, value, options = {}) {
    const bytes = value instanceof Uint8Array ? value : new TextEncoder().encode(String(value));
    this.objects.set(key, { bytes, options });
    return { key };
  }
  async get(key) {
    const item = this.objects.get(key);
    if (!item) return null;
    const bytes = item.bytes;
    return {
      body: new ReadableStream({ start(controller) { controller.enqueue(bytes); controller.close(); } }),
      async json() { return JSON.parse(new TextDecoder().decode(bytes)); },
      async arrayBuffer() { return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength); }
    };
  }
  async head(key) {
    const item = this.objects.get(key);
    return item ? { size: item.bytes.length, key } : null;
  }
  async list({ prefix }) {
    return { objects: [...this.objects.keys()].filter((key) => key.startsWith(prefix)).map((key) => ({ key })) };
  }
}

let worker;
before(async () => { ({ default: worker } = await import("../../apps/gamgam-play-distribution/worker.mjs")); });
const token = "test-admin-secret";
const env = () => ({ PLAY_INSTALLERS: new MemoryR2(), PLAY_ADMIN_TOKEN: token, ALLOWED_ORIGIN: "https://gmalhmdy.github.io" });
const request = (path, method = "GET", body, headers = {}) => new Request("https://play-api.example" + path, { method, body, headers });

test("health reports not ready until the R2 binding exists", async () => {
  const response = await worker.fetch(request("/health"), {});
  assert.equal(response.status, 200);
  assert.equal((await response.json()).status, "not_ready");
});

test("admin routes reject missing or incorrect credentials", async () => {
  const bindings = env();
  const response = await worker.fetch(request("/admin/apps/nakla", "POST", JSON.stringify({})), bindings);
  assert.equal(response.status, 401);
  assert.equal(bindings.PLAY_INSTALLERS.objects.size, 0);
});

test("catalog never exposes draft apps or draft packages", async () => {
  const bindings = env();
  const response = await worker.fetch(request("/api/play/v1/catalog"), bindings);
  assert.equal(response.status, 200);
  assert.deepEqual((await response.json()).apps, []);
});

test("APK upload is signature checked, staged, then published before download", async () => {
  const bindings = env();
  const auth = { authorization: "Bearer " + token, "content-type": "application/json" };
  const app = { id: "nakla", name: "نقلة", publisher: "NAKLA — نقلة", summary: "معاينة واختبار", category: "logistics-transport", applicationType: "native", ownerType: "gamgam", provenanceReference: "https://github.com/gmalhmdy/Naklaplatfrom", status: "published" };
  let response = await worker.fetch(request("/admin/apps/nakla", "POST", JSON.stringify(app), auth), bindings);
  assert.equal(response.status, 201);

  const invalid = new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7]);
  response = await worker.fetch(request("/admin/apps/nakla/releases/1.0.0/android?filename=nakla.apk", "PUT", invalid, {
    authorization: "Bearer " + token, "content-type": "application/octet-stream", "content-length": "8"
  }), bindings);
  assert.equal(response.status, 400);

  const apkHeader = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0, 0, 0, 0]);
  response = await worker.fetch(request("/admin/apps/nakla/releases/1.0.0/android?filename=nakla.apk", "PUT", apkHeader, {
    authorization: "Bearer " + token, "content-type": "application/octet-stream", "content-length": "8"
  }), bindings);
  assert.equal(response.status, 201);
  const staged = await response.json();
  assert.equal(staged.release.status, "draft");
  assert.equal(staged.release.malwareScan, "not_performed");
  assert.match(staged.release.sha256, /^[a-f0-9]{64}$/);

  response = await worker.fetch(request("/admin/apps/nakla/releases/1.0.0/android?filename=nakla-renamed.apk", "PUT", apkHeader, {
    authorization: "Bearer " + token, "content-type": "application/octet-stream", "content-length": "8"
  }), bindings);
  assert.equal(response.status, 409);
  assert.equal(bindings.PLAY_INSTALLERS.objects.has("packages/nakla/1.0.0/android/nakla-renamed.apk"), false);

  response = await worker.fetch(request("/api/play/v1/download/nakla/1.0.0/android"), bindings);
  assert.equal(response.status, 404);

  response = await worker.fetch(request("/admin/apps/nakla/releases/1.0.0/android/publish", "POST", "{}", auth), bindings);
  assert.equal(response.status, 200);

  response = await worker.fetch(request("/api/play/v1/catalog"), bindings);
  const catalog = await response.json();
  assert.equal(catalog.apps.length, 1);
  assert.equal(catalog.apps[0].releases[0].downloadUrl, "/api/play/v1/download/nakla/1.0.0/android");

  response = await worker.fetch(request("/api/play/v1/download/nakla/1.0.0/android"), bindings);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("x-content-type-options"), "nosniff");
  assert.equal(response.headers.get("x-gamgam-sha256"), staged.release.sha256);
  assert.deepEqual(new Uint8Array(await response.arrayBuffer()), apkHeader);

  response = await worker.fetch(request("/admin/apps/nakla/unpublish", "POST", "{}", auth), bindings);
  assert.equal(response.status, 200);
  response = await worker.fetch(request("/api/play/v1/download/nakla/1.0.0/android"), bindings);
  assert.equal(response.status, 404);
});


test("external publisher metadata requires a redistribution permission reference", async () => {
  const bindings = env();
  const body = { id: "external-app", name: "External", publisher: "Publisher", summary: "Description", category: "tools", applicationType: "native", ownerType: "external_authorized", provenanceReference: "https://publisher.example" };
  const response = await worker.fetch(request("/admin/apps/external-app", "POST", JSON.stringify(body), {
    authorization: "Bearer " + token, "content-type": "application/json"
  }), bindings);
  assert.equal(response.status, 400);
  assert.equal(bindings.PLAY_INSTALLERS.objects.size, 0);
});

test("cross-origin browser requests are rejected", async () => {
  const response = await worker.fetch(request("/api/play/v1/catalog", "GET", undefined, { origin: "https://evil.example" }), env());
  assert.equal(response.status, 403);
});
