export const VIDEO_STATES = Object.freeze({
  DRAFT: "draft",
  PENDING_REVIEW: "pending_review",
  APPROVED: "approved",
  REJECTED: "rejected",
  UNPUBLISHED: "unpublished",
  REMOVED: "removed",
});

const transitions = Object.freeze({
  draft: ["pending_review", "removed"],
  pending_review: ["approved", "rejected", "removed"],
  approved: ["unpublished", "removed"],
  rejected: ["draft", "removed"],
  unpublished: ["approved", "removed"],
  removed: [],
});

const allowedRightsBases = new Set(["owned", "licensed", "permission_granted"]);

export function hasClearedRights(rights) {
  return Boolean(
    rights &&
    allowedRightsBases.has(rights.basis) &&
    rights.status === "cleared" &&
    typeof rights.evidenceRef === "string" &&
    rights.evidenceRef.trim() &&
    typeof rights.reviewedBy === "string" &&
    rights.reviewedBy.trim() &&
    typeof rights.reviewedAt === "string" &&
    !Number.isNaN(Date.parse(rights.reviewedAt))
  );
}

export function isSafeSelfHostedHlsPath(value) {
  if (typeof value !== "string" || !value.startsWith("/media/")) return false;
  if (!value.endsWith(".m3u8")) return false;
  if (value.includes("..") || value.includes("\\\\") || /[?#\\s]/.test(value)) return false;
  return !/^[a-z][a-z0-9+.-]*:/i.test(value);
}

export function isPublicVideo(record) {
  return Boolean(
    record &&
    record.status === VIDEO_STATES.APPROVED &&
    record.visibility === "public" &&
    hasClearedRights(record.rights) &&
    isSafeSelfHostedHlsPath(record.playback?.hlsPath)
  );
}

export function toPublicVideo(record) {
  if (!isPublicVideo(record)) return null;
  return Object.freeze({
    id: record.id,
    title: record.title,
    description: record.description ?? "",
    language: record.language,
    category: record.category,
    creatorDisplayName: record.creatorDisplayName ?? null,
    publishedAt: record.publishedAt,
    playback: Object.freeze({ hlsPath: record.playback.hlsPath }),
  });
}

export function listPublicVideos(records) {
  if (!Array.isArray(records)) throw new TypeError("Video records must be an array");
  return records.map(toPublicVideo).filter(Boolean);
}

export function canTransitionVideo(from, to) {
  return Array.isArray(transitions[from]) && transitions[from].includes(to);
}
