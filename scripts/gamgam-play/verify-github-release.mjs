#!/usr/bin/env node
"use strict";
import { createHash } from "node:crypto";
import { writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

const MAX_ASSET_BYTES = 2 * 1024 * 1024 * 1024 - 1;
const PLATFORMS = new Set(["android", "windows", "macos", "linux"]);
const ALLOWED_DOWNLOAD_HOSTS = new Set(["github.com", "release-assets.githubusercontent.com", "objects.githubusercontent.com"]);

function fail(message) { throw new Error(message); }

function validateInputs({ repository, tag, fileName, platform, permissionReference }) {
  if (typeof repository !== "string" || !/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repository)) fail("repository must be owner/name using GitHub repository characters");
  if (typeof tag !== "string" || !tag || tag.length > 255 || /[\u0000-\u001f]/.test(tag)) fail("tag is missing or invalid");
  if (typeof fileName !== "string" || !fileName || fileName.length > 255 || fileName === "." || fileName === ".." || /[\\/\u0000-\u001f]/.test(fileName)) fail("fileName must be a single safe asset filename");
  if (!PLATFORMS.has(platform)) fail("platform must be android, windows, macos, or linux");
  if (repository.toLowerCase() !== "gmalhmdy/gamgam-platform") {
    if (typeof permissionReference !== "string" || !permissionReference) fail("permissionReference is required for apps outside the GAMGAM repository");
    let permissionUrl;
    try { permissionUrl = new URL(permissionReference); } catch { fail("permissionReference must be an HTTPS URL"); }
    if (permissionUrl.protocol !== "https:") fail("permissionReference must be an HTTPS URL");
  }
}

function parseAllowedDownloadUrl(rawUrl, label) {
  let url;
  try { url = new URL(rawUrl); } catch { fail(label + " URL is invalid"); }
  if (url.protocol !== "https:" || !ALLOWED_DOWNLOAD_HOSTS.has(url.hostname) ||
      url.port !== "" || url.username || url.password || url.hash) {
    fail(label + " URL is not an allowed HTTPS GitHub download URL");
  }
  return url;
}

function assertGitHubAssetUrl(rawUrl, repository, tag, fileName) {
  const url = parseAllowedDownloadUrl(rawUrl, "GitHub release asset");
  const [owner, name] = repository.split("/");
  const parts = url.pathname.split("/").filter(Boolean);
  if (url.hostname !== "github.com" || parts.length < 6 ||
      parts[0] !== owner || parts[1] !== name || parts[2] !== "releases" ||
      parts[3] !== "download" || parts[4] !== tag) {
    fail("Release asset URL does not match the requested GitHub repository and tag");
  }
  let decodedName;
  try { decodedName = decodeURIComponent(parts.slice(5).join("/")); }
  catch { fail("Release asset URL has invalid filename encoding"); }
  if (decodedName !== fileName) fail("Release asset URL filename does not match the requested asset");
  return url.href;
}

async function readResponseJson(response, label) {
  if (!response || response.ok !== true) fail(label + " request failed with HTTP " + (response?.status ?? "unknown"));
  try { return await response.json(); } catch { fail(label + " returned invalid JSON"); }
}

async function hashDownloadedAsset(response, expectedSize, maxBytes = MAX_ASSET_BYTES) {
  if (!response || response.ok !== true || response.status !== 200) fail("Release asset download failed with HTTP " + (response?.status ?? "unknown"));
  if (!response.body || typeof response.body.getReader !== "function") fail("Release asset response has no readable body");

  const hash = createHash("sha256");
  const reader = response.body.getReader();
  let sizeBytes = 0;
  try {
    if (response.url) parseAllowedDownloadUrl(response.url, "Final release asset response");
    const contentLength = response.headers?.get?.("content-length");
    if (contentLength && (!/^\d+$/.test(contentLength) || Number(contentLength) !== expectedSize)) {
      fail("Downloaded asset Content-Length does not match GitHub release metadata");
    }
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!(value instanceof Uint8Array)) fail("Release asset stream returned invalid bytes");
      sizeBytes += value.byteLength;
      if (sizeBytes > maxBytes || sizeBytes > expectedSize) {
        fail("Release asset exceeded its declared size or the configured file limit");
      }
      hash.update(value);
    }
    if (sizeBytes !== expectedSize) fail("Downloaded asset size does not match GitHub release metadata");
    return { sizeBytes, sha256: hash.digest("hex") };
  } catch (error) {
    await reader.cancel().catch(() => {});
    throw error;
  } finally {
    reader.releaseLock();
  }
}

export async function verifyGitHubReleaseAsset({
  repository, tag, fileName, platform, version, permissionReference,
  fetchImpl = globalThis.fetch, maxBytes = MAX_ASSET_BYTES,
}) {
  validateInputs({ repository, tag, fileName, platform, permissionReference });
  if (typeof fetchImpl !== "function") fail("A fetch implementation is required");
  if (!Number.isSafeInteger(maxBytes) || maxBytes < 1 || maxBytes > MAX_ASSET_BYTES) fail("maxBytes must be between 1 byte and the configured 2 GiB limit");

  const [owner, name] = repository.split("/");
  const apiUrl = "https://api.github.com/repos/" + encodeURIComponent(owner) + "/" +
    encodeURIComponent(name) + "/releases/tags/" + encodeURIComponent(tag);
  const releaseResponse = await fetchImpl(apiUrl, {
    method: "GET",
    headers: { accept: "application/vnd.github+json", "x-github-api-version": "2022-11-28", "user-agent": "GAMGAM-Play-Release-Verifier" },
    redirect: "error",
  });
  const release = await readResponseJson(releaseResponse, "GitHub release lookup");
  if (release.draft !== false || release.prerelease === true || release.tag_name !== tag) fail("The requested release is a draft, prerelease, or has a different tag");
  if (release.html_url !== "https://github.com/" + repository + "/releases/tag/" + encodeURIComponent(tag)) fail("GitHub release page URL does not match the requested repository and tag");
  if (!Array.isArray(release.assets)) fail("GitHub release has no valid assets list");

  const matches = release.assets.filter((asset) => asset && asset.name === fileName);
  if (matches.length !== 1) fail("The release must contain exactly one asset with the requested filename");
  const asset = matches[0];
  if (asset.state !== "uploaded" || !Number.isSafeInteger(asset.size) || asset.size < 1 || asset.size > maxBytes) fail("The selected GitHub asset is not uploaded or its size is outside the allowed limit");
  const downloadUrl = assertGitHubAssetUrl(asset.browser_download_url, repository, tag, fileName);

  let currentDownloadUrl = downloadUrl;
  let downloadResponse;
  for (let redirectCount = 0; redirectCount <= 5; redirectCount += 1) {
    downloadResponse = await fetchImpl(currentDownloadUrl, {
      method: "GET",
      headers: { accept: "application/octet-stream", "user-agent": "GAMGAM-Play-Release-Verifier" },
      redirect: "manual",
    });
    if (![301, 302, 303, 307, 308].includes(downloadResponse.status)) break;
    await downloadResponse.body?.cancel?.().catch(() => {});
    if (redirectCount === 5) fail("Release asset exceeded the redirect limit");
    const location = downloadResponse.headers?.get?.("location");
    if (!location) fail("Release asset redirect did not include a Location header");
    let nextUrl;
    try { nextUrl = new URL(location, currentDownloadUrl); }
    catch { fail("Release asset redirect URL is invalid"); }
    nextUrl = parseAllowedDownloadUrl(nextUrl.href, "Release asset redirect");
    currentDownloadUrl = nextUrl.href;
  }
  if (downloadResponse?.url) parseAllowedDownloadUrl(downloadResponse.url, "Final release asset response");
  const integrity = await hashDownloadedAsset(downloadResponse, asset.size, maxBytes);
  return {
    status: "published",
    verificationStatus: "verified",
    sha256: integrity.sha256,
    sizeBytes: integrity.sizeBytes,
    platform,
    version: version || tag.replace(/^v(?=\d)/, ""),
    tag,
    fileName,
    sourceRepository: repository,
    downloadUrl,
    releaseUrl: release.html_url,
    verifiedAt: new Date().toISOString(),
    verificationMethod: "downloaded-and-hashed",
    ...(permissionReference ? { redistributionPermissionReference: permissionReference } : {}),
  };
}

async function main(argv) {
  const [repository, tag, fileName, platform, version, permissionReference] = argv;
  if (!repository || !tag || !fileName || !platform) fail("Usage: node scripts/gamgam-play/verify-github-release.mjs <owner/repo> <tag> <asset-filename> <platform> [version] [permission-reference]");
  const installer = await verifyGitHubReleaseAsset({ repository, tag, fileName, platform, version, permissionReference });
  const output = JSON.stringify(installer, null, 2) + "\n";
  await writeFile("installer.json", output, { encoding: "utf8", flag: "w" });
  process.stdout.write(output);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).catch((error) => {
    process.stderr.write("Release verification failed: " + error.message + "\n");
    process.exitCode = 1;
  });
}
