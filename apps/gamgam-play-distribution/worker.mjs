const DEFAULT_ALLOWED_ORIGIN = "https://gmalhmdy.github.io";
const MAX_UPLOAD_BYTES = 100 * 1024 * 1024;
const APP_ID = /^[a-z0-9][a-z0-9-]{1,62}$/;
const VERSION = /^[0-9A-Za-z][0-9A-Za-z.+_-]{0,63}$/;
const EXTENSIONS = {
  android: new Set([".apk"]),
  windows: new Set([".exe", ".msi"]),
  macos: new Set([".dmg", ".pkg"]),
  linux: new Set([".deb", ".rpm", ".appimage"])
};

function json(status, payload, headers = {}) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
      "referrer-policy": "no-referrer",
      ...headers
    }
  });
}

function cors(origin, allowedOrigin) {
  if (!origin || origin !== allowedOrigin) return {};
  return {
    "access-control-allow-origin": allowedOrigin,
    "access-control-allow-methods": "GET, POST, PUT, OPTIONS",
    "access-control-allow-headers": "content-type, authorization, x-file-size",
    "access-control-max-age": "600",
    "vary": "Origin"
  };
}

function validText(value, max) {
  return typeof value === "string" && value.trim().length > 0 && value.trim().length <= max;
}

function safeFilename(value, platform) {
  if (!validText(value, 180) || value.includes("/") || value.includes("\\") || value.includes("..")) return false;
  const dot = value.lastIndexOf(".");
  if (dot < 0) return false;
  return EXTENSIONS[platform]?.has(value.slice(dot).toLowerCase()) === true;
}

function hasExpectedSignature(bytes, platform, filename) {
  const starts = (...values) => values.every((value, i) => bytes[i] === value);
  if (platform === "android") return starts(0x50, 0x4b, 0x03, 0x04) || starts(0x50, 0x4b, 0x05, 0x06);
  if (platform === "windows" && filename.toLowerCase().endsWith(".exe")) return starts(0x4d, 0x5a);
  if (platform === "windows" && filename.toLowerCase().endsWith(".msi")) return starts(0xd0, 0xcf, 0x11, 0xe0);
  if (platform === "linux" && filename.toLowerCase().endsWith(".deb")) return bytes.length >= 8 && new TextDecoder().decode(bytes.slice(0, 8)) === "!<arch>\n";
  if (platform === "linux" && filename.toLowerCase().endsWith(".rpm")) return starts(0xed, 0xab, 0xee, 0xdb);
  if (platform === "linux" && filename.toLowerCase().endsWith(".appimage")) return starts(0x7f, 0x45, 0x4c, 0x46);
  if (platform === "macos" && filename.toLowerCase().endsWith(".pkg")) return new TextDecoder().decode(bytes.slice(0, 4)) === "xar!";
  if (platform === "macos" && filename.toLowerCase().endsWith(".dmg")) {
    return bytes.length >= 512 && new TextDecoder().decode(bytes.slice(bytes.length - 512, bytes.length - 508)) === "koly";
  }
  return false;
}

function appKey(id) {
  return "apps/" + id + ".json";
}

function releaseKey(id, version, platform) {
  return "releases/" + id + "/" + version + "/" + platform + ".json";
}

function packageKey(id, version, platform, filename) {
  return "packages/" + id + "/" + version + "/" + platform + "/" + filename;
}

async function readJson(bucket, key) {
  const object = await bucket.get(key);
  if (!object) return null;
  try { return await object.json(); } catch { return null; }
}

async function writeJson(bucket, key, value) {
  await bucket.put(key, JSON.stringify(value), {
    httpMetadata: { contentType: "application/json; charset=utf-8", cacheControl: "no-store" }
  });
}

function validApp(body) {
  return body && APP_ID.test(body.id || "") &&
    validText(body.name, 100) && validText(body.publisher, 120) &&
    validText(body.summary, 500) && validText(body.category, 60) &&
    (body.applicationType === "native" || body.applicationType === "pwa" || body.applicationType === "web") &&
    (body.ownerType === "gamgam" || body.ownerType === "external_authorized") &&
    validText(body.provenanceReference, 500) &&
    (body.ownerType !== "external_authorized" || validText(body.permissionReference, 500));
}

function safeDownloadName(value) {
  return String(value || "application").replace(/[^A-Za-z0-9._-]/g, "_").slice(0, 180) || "application";
}

export default {
  async fetch(request, env = {}) {
    const url = new URL(request.url);
    const origin = request.headers.get("origin");
    const allowedOrigin = env.ALLOWED_ORIGIN || DEFAULT_ALLOWED_ORIGIN;
    const corsHeaders = cors(origin, allowedOrigin);
    const bucket = env.PLAY_INSTALLERS;

    if (origin && origin !== allowedOrigin) {
      return json(403, { status: "error", code: "ORIGIN_NOT_ALLOWED" });
    }

    if (request.method === "OPTIONS") {
      if (!origin || origin !== allowedOrigin) return json(403, { status: "error", code: "ORIGIN_NOT_ALLOWED" });
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    if (url.pathname === "/health" && request.method === "GET") {
      return json(200, {
        service: "GAMGAM Play Distribution API",
        status: bucket && ["get", "put", "head", "list"].every((method) => typeof bucket[method] === "function") ? "ready" : "not_ready",
        storage_connected: !!bucket && ["get", "put", "head", "list"].every((method) => typeof bucket[method] === "function"),
        admin_configured: validText(env.PLAY_ADMIN_TOKEN, 512),
        billing_enabled: false
      }, corsHeaders);
    }

    if (!bucket || !["get", "put", "head", "list"].every((method) => typeof bucket[method] === "function")) {
      return json(503, { status: "error", code: "STORAGE_NOT_CONFIGURED" }, corsHeaders);
    }

    if (url.pathname === "/api/play/v1/catalog" && request.method === "GET") {
      try {
        const listed = await bucket.list({ prefix: "apps/", limit: 500 });
        const apps = [];
        for (const item of listed.objects || []) {
          const app = await readJson(bucket, item.key);
          if (!app || app.status !== "published") continue;
          const releases = [];
          for (const releaseRef of app.releases || []) {
            const release = await readJson(bucket, releaseKey(app.id, releaseRef.version, releaseRef.platform));
            if (release?.status === "published") releases.push({
              version: release.version,
              platform: release.platform,
              filename: release.filename,
              size: release.size,
              sha256: release.sha256,
              publishedAt: release.publishedAt,
              downloadUrl: "/api/play/v1/download/" + app.id + "/" + release.version + "/" + release.platform
            });
          }
          apps.push({
            id: app.id, name: app.name, publisher: app.publisher, summary: app.summary,
            category: app.category, applicationType: app.applicationType, ownerType: app.ownerType,
            status: app.status, releases
          });
        }
        return json(200, { schemaVersion: 1, generatedAt: new Date().toISOString(), apps }, corsHeaders);
      } catch {
        return json(503, { status: "error", code: "CATALOG_UNAVAILABLE" }, corsHeaders);
      }
    }

    const downloadMatch = url.pathname.match(/^\/api\/play\/v1\/download\/([a-z0-9-]+)\/([0-9A-Za-z.+_-]+)\/(android|windows|macos|linux)$/);
    if (downloadMatch && request.method === "GET") {
      const [, id, version, platform] = downloadMatch;
      if (!APP_ID.test(id) || !VERSION.test(version)) return json(400, { status: "error", code: "INVALID_RELEASE" }, corsHeaders);
      const app = await readJson(bucket, appKey(id));
      if (!app || app.status !== "published") return json(404, { status: "error", code: "APP_NOT_FOUND" }, corsHeaders);
      const release = await readJson(bucket, releaseKey(id, version, platform));
      if (!release || release.status !== "published") return json(404, { status: "error", code: "RELEASE_NOT_FOUND" }, corsHeaders);
      const object = await bucket.get(release.objectKey);
      if (!object) return json(404, { status: "error", code: "PACKAGE_NOT_FOUND" }, corsHeaders);
      const headers = new Headers(corsHeaders);
      headers.set("content-type", "application/octet-stream");
      headers.set("content-length", String(release.size));
      headers.set("content-disposition", 'attachment; filename="' + safeDownloadName(release.filename) + '"');
      headers.set("x-content-type-options", "nosniff");
      headers.set("cache-control", "public, max-age=300");
      headers.set("etag", '"' + release.sha256 + '"');
      headers.set("x-gamgam-sha256", release.sha256);
      return new Response(object.body, { status: 200, headers });
    }

    if (url.pathname.startsWith("/admin/")) {
      const expected = env.PLAY_ADMIN_TOKEN;
      const supplied = request.headers.get("authorization") || "";
      if (!validText(expected, 512) || supplied !== "Bearer " + expected) {
        return json(401, { status: "error", code: "ADMIN_UNAUTHORIZED" }, corsHeaders);
      }

      const createMatch = url.pathname.match(/^\/admin\/apps\/([a-z0-9-]+)$/);
      if (createMatch && request.method === "POST") {
        let body;
        try { body = await request.json(); } catch { return json(400, { status: "error", code: "INVALID_JSON" }, corsHeaders); }
        if (!validApp(body) || body.id !== createMatch[1]) return json(400, { status: "error", code: "INVALID_APP_METADATA" }, corsHeaders);
        const key = appKey(body.id);
        const existing = await readJson(bucket, key);
        const app = {
          schemaVersion: 1,
          id: body.id,
          name: body.name.trim(),
          publisher: body.publisher.trim(),
          summary: body.summary.trim(),
          category: body.category.trim(),
          applicationType: body.applicationType,
          ownerType: body.ownerType,
          provenanceReference: body.provenanceReference.trim(),
          permissionReference: body.ownerType === "external_authorized" ? body.permissionReference.trim() : null,
          status: body.status === "published" ? "published" : "draft",
          createdAt: existing?.createdAt || new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          releases: Array.isArray(existing?.releases) ? existing.releases : []
        };
        await writeJson(bucket, key, app);
        return json(existing ? 200 : 201, { status: "ok", app }, corsHeaders);
      }

      const appStatusMatch = url.pathname.match(/^\/admin\/apps\/([a-z0-9-]+)\/(publish|unpublish)$/);
      if (appStatusMatch && request.method === "POST") {
        const [, id, action] = appStatusMatch;
        const key = appKey(id);
        const app = await readJson(bucket, key);
        if (!app) return json(404, { status: "error", code: "APP_NOT_FOUND" }, corsHeaders);
        app.status = action === "publish" ? "published" : "draft";
        app.updatedAt = new Date().toISOString();
        await writeJson(bucket, key, app);
        return json(200, { status: "ok", app }, corsHeaders);
      }

      const uploadMatch = url.pathname.match(/^\/admin\/apps\/([a-z0-9-]+)\/releases\/([0-9A-Za-z.+_-]+)\/(android|windows|macos|linux)$/);
      if (uploadMatch && request.method === "PUT") {
        const [, id, version, platform] = uploadMatch;
        if (!APP_ID.test(id) || !VERSION.test(version)) return json(400, { status: "error", code: "INVALID_RELEASE" }, corsHeaders);
        const app = await readJson(bucket, appKey(id));
        if (!app) return json(404, { status: "error", code: "APP_NOT_FOUND" }, corsHeaders);
        if (app.applicationType !== "native") return json(409, { status: "error", code: "NATIVE_INSTALLER_NOT_ALLOWED_FOR_WEB_APP" }, corsHeaders);
        const filename = url.searchParams.get("filename") || "";
        const length = Number(request.headers.get("content-length") || request.headers.get("x-file-size") || 0);
        if (!safeFilename(filename, platform) || !Number.isSafeInteger(length) || length < 8 || length > MAX_UPLOAD_BYTES) {
          return json(413, { status: "error", code: "INVALID_FILE_OR_SIZE", maxBytes: MAX_UPLOAD_BYTES }, corsHeaders);
        }
        const metadataKey = releaseKey(id, version, platform);
        if (await bucket.head(metadataKey)) return json(409, { status: "error", code: "RELEASE_ALREADY_EXISTS" }, corsHeaders);
        const key = packageKey(id, version, platform, filename);
        if (await bucket.head(key)) return json(409, { status: "error", code: "PACKAGE_ALREADY_EXISTS" }, corsHeaders);
        const reader = request.body?.getReader();
        if (!reader) return json(400, { status: "error", code: "EMPTY_UPLOAD" }, corsHeaders);
        const chunks = [];
        let received = 0;
        try {
          while (true) {
            const part = await reader.read();
            if (part.done) break;
            received += part.value.byteLength;
            if (received > MAX_UPLOAD_BYTES) {
              await reader.cancel();
              return json(413, { status: "error", code: "UPLOAD_TOO_LARGE", maxBytes: MAX_UPLOAD_BYTES }, corsHeaders);
            }
            if (received > length) {
              await reader.cancel();
              return json(400, { status: "error", code: "FILE_SIZE_MISMATCH" }, corsHeaders);
            }
            chunks.push(part.value);
          }
        } catch {
          return json(400, { status: "error", code: "UPLOAD_READ_FAILED" }, corsHeaders);
        }
        if (received !== length) return json(400, { status: "error", code: "FILE_SIZE_MISMATCH" }, corsHeaders);
        const bytes = new Uint8Array(received);
        let offset = 0;
        for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
        if (!hasExpectedSignature(bytes, platform, filename)) {
          return json(400, { status: "error", code: "FILE_SIGNATURE_OR_SIZE_INVALID" }, corsHeaders);
        }
        const digest = await crypto.subtle.digest("SHA-256", bytes);
        const sha256 = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
        await bucket.put(key, bytes, {
          httpMetadata: { contentType: "application/octet-stream", contentDisposition: 'attachment; filename="' + safeDownloadName(filename) + '"' },
          customMetadata: { appId: id, version, platform, sha256 }
        });
        const release = {
          schemaVersion: 1,
          appId: id,
          version,
          platform,
          filename,
          size: bytes.length,
          sha256,
          objectKey: key,
          status: "draft",
          malwareScan: "not_performed",
          uploadedAt: new Date().toISOString(),
          publishedAt: null
        };
        await writeJson(bucket, releaseKey(id, version, platform), release);
        const ref = { version, platform };
        const refs = app.releases || [];
        if (!refs.some((item) => item.version === version && item.platform === platform)) refs.push(ref);
        app.releases = refs;
        app.updatedAt = new Date().toISOString();
        await writeJson(bucket, appKey(id), app);
        return json(201, { status: "ok", release: { ...release, objectKey: undefined } }, corsHeaders);
      }

      const publishMatch = url.pathname.match(/^\/admin\/apps\/([a-z0-9-]+)\/releases\/([0-9A-Za-z.+_-]+)\/(android|windows|macos|linux)\/(publish|unpublish)$/);
      if (publishMatch && request.method === "POST") {
        const [, id, version, platform, action] = publishMatch;
        const key = releaseKey(id, version, platform);
        const release = await readJson(bucket, key);
        if (!release || !(await bucket.head(release.objectKey))) return json(404, { status: "error", code: "RELEASE_NOT_FOUND" }, corsHeaders);
        release.status = action === "publish" ? "published" : "draft";
        release.publishedAt = action === "publish" ? new Date().toISOString() : null;
        await writeJson(bucket, key, release);
        return json(200, { status: "ok", release: { ...release, objectKey: undefined } }, corsHeaders);
      }
    }

    return json(404, { status: "error", code: "NOT_FOUND" }, corsHeaders);
  }
};
