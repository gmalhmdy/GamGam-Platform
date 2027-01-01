import { isPublicVideo, isSafeSelfHostedHlsPath } from "./catalog.mjs";

export function isSafeSelfHostedAssetPath(value) {
  return typeof value === "string" &&
    value.startsWith("/media/") &&
    !value.includes("..") &&
    !value.includes("\\\\") &&
    !/[?#\\s]/.test(value) &&
    !/^[a-z][a-z0-9+.-]*:/i.test(value) &&
    /\\.(?:jpg|jpeg|png|webp)$/i.test(value);
}

export function getPublicPlayableVideos(records) {
  if (!Array.isArray(records)) throw new TypeError("Video records must be an array");
  return records.filter(isPublicVideo).map((record) => ({
    id: record.id,
    title: record.title,
    description: record.description ?? "",
    language: record.language ?? "",
    category: record.category ?? "",
    creatorDisplayName: record.creatorDisplayName ?? "",
    publishedAt: record.publishedAt ?? "",
    playback: { hlsPath: record.playback.hlsPath },
    posterPath: isSafeSelfHostedAssetPath(record.playback.posterPath)
      ? record.playback.posterPath
      : null,
  })).filter((record) =>
    typeof record.id === "string" && record.id.trim() &&
    typeof record.title === "string" && record.title.trim() &&
    isSafeSelfHostedHlsPath(record.playback.hlsPath)
  );
}
