import test from "node:test";
import assert from "node:assert/strict";
import {
  VIDEO_STATES,
  canTransitionVideo,
  hasClearedRights,
  isPublicVideo,
  isSafeSelfHostedHlsPath,
  listPublicVideos,
  toPublicVideo,
} from "../../apps/gamgam-video/domain/catalog.mjs";

const approvedVideo = () => ({
  id: "vid-001",
  title: "عنوان فيديو",
  description: "وصف",
  language: "ar",
  category: "education",
  creatorDisplayName: "GAMGAM",
  status: VIDEO_STATES.APPROVED,
  visibility: "public",
  publishedAt: "2027-01-01T12:00:00.000Z",
  rights: {
    basis: "owned",
    status: "cleared",
    evidenceRef: "rights/evidence/vid-001",
    reviewedBy: "rights-reviewer",
    reviewedAt: "2027-01-01T11:00:00.000Z",
    privateNotes: "must never be public",
  },
  playback: {
    hlsPath: "/media/vid-001/master.m3u8",
    storageKey: "private/source/vid-001.mov",
  },
  internalAccountId: "private-account-id",
});

test("only an approved, public, rights-cleared video with a self-hosted HLS path is public", () => {
  assert.equal(isPublicVideo(approvedVideo()), true);
  const withoutRights = approvedVideo();
  withoutRights.rights.evidenceRef = "";
  assert.equal(isPublicVideo(withoutRights), false);
  const pending = approvedVideo();
  pending.status = VIDEO_STATES.PENDING_REVIEW;
  assert.equal(isPublicVideo(pending), false);
  const external = approvedVideo();
  external.playback.hlsPath = "https://video-vendor.example/master.m3u8";
  assert.equal(isPublicVideo(external), false);
});

test("rights clearance requires an allowed basis, evidence, reviewer and valid review time", () => {
  assert.equal(hasClearedRights(approvedVideo().rights), true);
  for (const patch of [
    { basis: "unknown" },
    { evidenceRef: " " },
    { reviewedBy: "" },
    { reviewedAt: "not-a-date" },
    { status: "pending" },
  ]) {
    assert.equal(hasClearedRights({ ...approvedVideo().rights, ...patch }), false);
  }
});

test("HLS paths must be relative to the JAMALCO media origin and traversal-safe", () => {
  assert.equal(isSafeSelfHostedHlsPath("/media/a/master.m3u8"), true);
  for (const path of [
    "https://third-party.example/media/master.m3u8",
    "//third-party.example/media/master.m3u8",
    "/media/../private/master.m3u8",
    "/media/master.m3u8?token=secret",
    "/media/master.m3u8#fragment",
    "/media\\\\..\\\\private\\\\master.m3u8",
    "/uploads/master.m3u8",
    "/media/master.mp4",
  ]) {
    assert.equal(isSafeSelfHostedHlsPath(path), false, path);
  }
});

test("public projection never exposes rights evidence, storage keys or account identifiers", () => {
  const result = toPublicVideo(approvedVideo());
  assert.deepEqual(Object.keys(result).sort(), [
    "category", "creatorDisplayName", "description", "id", "language",
    "playback", "publishedAt", "title",
  ]);
  assert.equal(JSON.stringify(result).includes("private-account-id"), false);
  assert.equal(JSON.stringify(result).includes("private/source"), false);
  assert.equal(JSON.stringify(result).includes("rights/evidence"), false);
  assert.equal(listPublicVideos([approvedVideo(), { ...approvedVideo(), status: "draft" }]).length, 1);
});

test("video lifecycle transitions are explicit and removed is terminal", () => {
  assert.equal(canTransitionVideo("draft", "pending_review"), true);
  assert.equal(canTransitionVideo("pending_review", "approved"), true);
  assert.equal(canTransitionVideo("approved", "unpublished"), true);
  assert.equal(canTransitionVideo("removed", "approved"), false);
  assert.equal(canTransitionVideo("draft", "approved"), false);
});
