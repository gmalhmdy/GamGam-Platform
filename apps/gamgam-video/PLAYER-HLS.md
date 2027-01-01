# GAMGAM Video player and HLS contract

## Playback
- The player accepts only catalog records that are approved, public, and have complete cleared-rights evidence.
- HLS manifests must use same-origin absolute paths below `/media/` and end in `.m3u8`. External media URLs, protocol-relative URLs, traversal, query strings, and fragments are rejected.
- Safari/iOS use native HLS when Managed Media Source is available; other browsers use hls.js where Media Source Extensions are supported.
- Browsers without native HLS use the pinned open-source hls.js ESM build (version 1.7.5). This library is player code only; it does not host, proxy, store, or deliver GAMGAM video files. Video manifests, segments, posters, and source files remain on JAMALCO-controlled infrastructure.
- If the hls.js module cannot be loaded, playback reports a clear unsupported/unavailable state; it never falls back to an external video host.

## Catalog playback fields
A public record may include:
```json
{
  "playback": {
    "hlsPath": "/media/<video-id>/master.m3u8",
    "posterPath": "/media/<video-id>/poster.webp"
  }
}
```
The poster is optional. It must be a same-origin path under `/media/` with a jpg, jpeg, png, or webp extension. The public projection never exposes source storage keys, rights evidence, reviewer notes, or account identifiers.

## HLS packaging expectations
- HLS VOD playlists should be valid UTF-8 `.m3u8` files.
- Variant playlists and media segments must resolve relative to the master playlist and remain under the same `/media/<video-id>/` directory.
- Serve `.m3u8` as `application/vnd.apple.mpegurl` (or `application/x-mpegURL`) and `.ts` as `video/mp2t`; fragmented MP4 segments should use `video/mp4` and initialization maps `video/mp4`.
- Enable byte-range requests and HTTP range support on the future JAMALCO-owned origin. Use HTTPS in any network deployment.
- This change supplies the browser player only. It does not create an origin server, upload pipeline, FFmpeg transcoding, media storage, public access, or live playback.

## Privacy and rights
Do not add a video to the public catalog until rights review is complete. Keep private source paths and rights evidence outside the public projection. Do not use real user content as test fixtures.
