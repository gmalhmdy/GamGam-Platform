"use strict";
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { verifyGitHubReleaseAsset } from "../../scripts/gamgam-play/verify-github-release.mjs";

const repository = "gmalhmdy/Naklaplatfrom";
const tag = "v1.2.3";
const fileName = "nakla release.apk";
const bytes = new TextEncoder().encode("test fixture bytes - not an installable APK");
const sha256 = createHash("sha256").update(bytes).digest("hex");
const permissionReference = "https://github.com/gmalhmdy/Naklaplatfrom/blob/main/DISTRIBUTION.md";

function release(overrides = {}) {
  return {
    draft: false, prerelease: false, tag_name: tag,
    html_url: "https://github.com/" + repository + "/releases/tag/" + tag,
    assets: [{
      name: fileName, state: "uploaded", size: bytes.byteLength,
      browser_download_url: "https://github.com/" + repository + "/releases/download/" + tag + "/nakla%20release.apk",
    }],
    ...overrides,
  };
}

function streamResponse(data = bytes, overrides = {}) {
  const body = new ReadableStream({ start(controller) { controller.enqueue(data); controller.close(); } });
  return {
    ok: true, status: 200,
    url: "https://release-assets.githubusercontent.com/github-production-release-asset/test",
    headers: new Headers({ "content-length": String(data.byteLength) }),
    body, ...overrides,
  };
}

function mockFetch(releaseData = release(), assetResponse = streamResponse()) {
  const calls = [];
  const fetchImpl = async (url) => {
    calls.push(String(url));
    if (String(url).startsWith("https://api.github.com/")) return { ok: true, status: 200, json: async () => releaseData };
    return assetResponse;
  };
  fetchImpl.calls = calls;
  return fetchImpl;
}

test("fetches the published release asset and calculates SHA-256 from downloaded bytes", async () => {
  const fetchImpl = mockFetch();
  const result = await verifyGitHubReleaseAsset({ repository, tag, fileName, platform: "android", permissionReference, fetchImpl });
  assert.equal(fetchImpl.calls.length, 2);
  assert.match(fetchImpl.calls[0], /releases\/tags\/v1\.2\.3$/);
  assert.equal(result.status, "published");
  assert.equal(result.verificationStatus, "verified");
  assert.equal(result.sha256, sha256);
  assert.equal(result.sizeBytes, bytes.byteLength);
  assert.equal(result.downloadUrl, release().assets[0].browser_download_url);
  assert.equal(result.sourceRepository, repository);
  assert.equal(result.redistributionPermissionReference, permissionReference);
  assert.equal(result.verificationMethod, "downloaded-and-hashed");
});

test("rejects drafts, prereleases, and tag mismatches", async (t) => {
  for (const patch of [{ draft: true }, { prerelease: true }, { tag_name: "v9.9.9" }]) {
    await t.test(JSON.stringify(patch), async () => {
      await assert.rejects(verifyGitHubReleaseAsset({ repository, tag, fileName, platform: "android", permissionReference, fetchImpl: mockFetch(release(patch)) }), /draft, prerelease, or has a different tag/);
    });
  }
});

test("rejects missing, duplicate, unuploaded, and oversized assets", async (t) => {
  const base = release();
  const cases = [
    { assets: [] },
    { assets: [base.assets[0], base.assets[0]] },
    { assets: [{ ...base.assets[0], state: "starter" }] },
    { assets: [{ ...base.assets[0], size: 0 }] },
    { assets: [{ ...base.assets[0], size: 2 * 1024 * 1024 * 1024 }] },
  ];
  for (const changed of cases) {
    await t.test("asset metadata rejection", async () => {
      await assert.rejects(verifyGitHubReleaseAsset({ repository, tag, fileName, platform: "android", permissionReference, fetchImpl: mockFetch({ ...base, ...changed }) }));
    });
  }
});

test("rejects unsafe repositories, filenames, platforms, and missing external permission", async (t) => {
  const common = { repository, tag, fileName, platform: "android", permissionReference, fetchImpl: mockFetch() };
  for (const patch of [
    { repository: "../other/repo" }, { fileName: "../nakla.apk" }, { platform: "web" }, { permissionReference: undefined },
  ]) {
    await t.test("input validation", async () => { await assert.rejects(verifyGitHubReleaseAsset({ ...common, ...patch })); });
  }
});

test("rejects a release asset URL outside the requested repository and tag", async () => {
  const bad = release();
  bad.assets[0].browser_download_url = "https://evil.example/file.apk";
  await assert.rejects(verifyGitHubReleaseAsset({ repository, tag, fileName, platform: "android", permissionReference, fetchImpl: mockFetch(bad) }), /not an allowed HTTPS GitHub download URL/);
});

test("rejects a download redirected to an untrusted host", async () => {
  const response = streamResponse(bytes, { url: "https://evil.example/malware.apk" });
  await assert.rejects(verifyGitHubReleaseAsset({ repository, tag, fileName, platform: "android", permissionReference, fetchImpl: mockFetch(release(), response) }), /not an allowed HTTPS GitHub download URL/);
});

test("rejects truncated or changed download bytes", async () => {
  const short = new TextEncoder().encode("truncated");
  await assert.rejects(verifyGitHubReleaseAsset({ repository, tag, fileName, platform: "android", permissionReference, fetchImpl: mockFetch(release(), streamResponse(short)) }), /Content-Length|size does not match/);
});

test("cancels a streamed download when actual bytes exceed the declared size and limit", async () => {
  const large = new Uint8Array(20);
  const changedRelease = release();
  changedRelease.assets[0].size = 10;
  let cancelled = false;
  const body = new ReadableStream({
    start(controller) { controller.enqueue(large); },
    cancel() { cancelled = true; },
  });
  const response = streamResponse(large, { body, headers: new Headers() });
  await assert.rejects(
    verifyGitHubReleaseAsset({ repository, tag, fileName, platform: "android", permissionReference, maxBytes: 10, fetchImpl: mockFetch(changedRelease, response) }),
    /exceeded its declared size or the configured file limit/,
  );
  assert.equal(cancelled, true);
});

test("blocks an untrusted redirect before requesting the redirect target", async () => {
  const calls = [];
  const fetchImpl = async (url) => {
    calls.push(String(url));
    if (String(url).startsWith("https://api.github.com/")) return { ok: true, status: 200, json: async () => release() };
    return {
      ok: false,
      status: 302,
      headers: new Headers({ location: "https://evil.example/payload.apk" }),
      body: null,
    };
  };
  await assert.rejects(
    verifyGitHubReleaseAsset({ repository, tag, fileName, platform: "android", permissionReference, fetchImpl }),
    /not an allowed HTTPS GitHub download URL/,
  );
  assert.equal(calls.length, 2);
});


test("rejects a short stream even when Content-Length is absent", async () => {
  const short = new TextEncoder().encode("short");
  const response = streamResponse(short, { headers: new Headers() });
  await assert.rejects(
    verifyGitHubReleaseAsset({ repository, tag, fileName, platform: "android", permissionReference, fetchImpl: mockFetch(release(), response) }),
    /size does not match/,
  );
});

test("rejects redirect URLs with non-standard ports or embedded credentials", async (t) => {
  for (const location of [
    "https://release-assets.githubusercontent.com:8443/file.apk",
    "https://user:password@release-assets.githubusercontent.com/file.apk",
  ]) {
    await t.test(location, async () => {
      const fetchImpl = async (url) => {
        if (String(url).startsWith("https://api.github.com/")) return { ok: true, status: 200, json: async () => release() };
        return { ok: false, status: 302, headers: new Headers({ location }), body: null };
      };
      await assert.rejects(
        verifyGitHubReleaseAsset({ repository, tag, fileName, platform: "android", permissionReference, fetchImpl }),
        /not an allowed HTTPS GitHub download URL/,
      );
    });
  }
});

test("follows a valid HTTPS GitHub asset redirect and hashes the final bytes", async () => {
  const calls = [];
  const fetchImpl = async (url) => {
    calls.push(String(url));
    if (String(url).startsWith("https://api.github.com/")) return { ok: true, status: 200, json: async () => release() };
    if (String(url).startsWith("https://github.com/")) {
      return { ok: false, status: 302, headers: new Headers({ location: "https://release-assets.githubusercontent.com/file.apk" }), body: null };
    }
    return streamResponse();
  };
  const result = await verifyGitHubReleaseAsset({ repository, tag, fileName, platform: "android", permissionReference, fetchImpl });
  assert.equal(calls.length, 3);
  assert.equal(result.sha256, sha256);
});

test("rejects more than five redirects without requesting a sixth target", async () => {
  let assetRequests = 0;
  const fetchImpl = async (url) => {
    if (String(url).startsWith("https://api.github.com/")) return { ok: true, status: 200, json: async () => release() };
    assetRequests += 1;
    return {
      ok: false,
      status: 302,
      headers: new Headers({ location: "https://release-assets.githubusercontent.com/redirect-" + assetRequests }),
      body: null,
    };
  };
  await assert.rejects(
    verifyGitHubReleaseAsset({ repository, tag, fileName, platform: "android", permissionReference, fetchImpl }),
    /redirect limit/,
  );
  assert.equal(assetRequests, 6);
});

test("rejects a final response URL containing credentials or a non-standard port", async (t) => {
  for (const url of [
    "https://user:pass@release-assets.githubusercontent.com/file.apk",
    "https://release-assets.githubusercontent.com:9443/file.apk",
  ]) {
    await t.test(url, async () => {
      const response = streamResponse(bytes, { url });
      await assert.rejects(
        verifyGitHubReleaseAsset({ repository, tag, fileName, platform: "android", permissionReference, fetchImpl: mockFetch(release(), response) }),
        /not an allowed HTTPS GitHub download URL/,
      );
    });
  }
});
