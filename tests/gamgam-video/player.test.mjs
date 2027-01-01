import test from "node:test";
import assert from "node:assert/strict";
import { VIDEO_STATES } from "../../apps/gamgam-video/domain/catalog.mjs";
import {
  getPublicPlayableVideos,
  isSafeSelfHostedAssetPath,
} from "../../apps/gamgam-video/domain/player.mjs";

const video = () => ({
  id: "video-001",
  title: "فيديو تعليمي",
  description: "وصف الفيديو",
  language: "ar",
  category: "education",
  creatorDisplayName: "GAMGAM",
  status: VIDEO_STATES.APPROVED,
  visibility: "public",
  publishedAt: "2027-01-01T12:00:00.000Z",
  rights: {
    basis: "owned",
    status: "cleared",
    evidenceRef: "rights/video-001",
    reviewedBy: "reviewer",
    reviewedAt: "2027-01-01T11:00:00.000Z",
  },
  playback: {
    hlsPath: "/media/video-001/master.m3u8",
    posterPath: "/media/video-001/poster.webp",
    storageKey: "private/video-001.mov",
  },
  internalAccountId: "private-account",
});

test("player catalog includes only approved public records with cleared rights and safe self-hosted HLS", () => {
  const hidden = video();
  hidden.visibility = "private";
  const external = video();
  external.playback.hlsPath = "https://media.example/master.m3u8";
  const pending = video();
  pending.status = VIDEO_STATES.PENDING_REVIEW;
  const result = getPublicPlayableVideos([video(), hidden, external, pending]);
  assert.equal(result.length, 1);
  assert.equal(result[0].playback.hlsPath, "/media/video-001/master.m3u8");
});

test("public player projection excludes internal storage, rights and account fields", () => {
  const result = getPublicPlayableVideos([video()])[0];
  assert.deepEqual(Object.keys(result).sort(), [
    "category", "creatorDisplayName", "description", "id", "language",
    "playback", "posterPath", "publishedAt", "title",
  ]);
  assert.equal(JSON.stringify(result).includes("private/video-001.mov"), false);
  assert.equal(JSON.stringify(result).includes("private-account"), false);
  assert.equal(JSON.stringify(result).includes("rights/video-001"), false);
});

test("poster assets must remain local media paths with image extensions", () => {
  assert.equal(isSafeSelfHostedAssetPath("/media/a/poster.webp"), true);
  for (const path of [
    "https://images.example/poster.webp",
    "//images.example/poster.webp",
    "/media/../private/poster.webp",
    "/media/poster.webp?token=secret",
    "/media/poster.svg",
    "/uploads/poster.webp",
  ]) assert.equal(isSafeSelfHostedAssetPath(path), false, path);
});

test("invalid catalog input is rejected", () => {
  assert.throws(() => getPublicPlayableVideos(null), /array/);
});
