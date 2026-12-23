# GAMGAM Play installer distribution

## Current provider: GitHub Releases (no billing setup)

GAMGAM Play uses public GitHub Releases assets as the installer file host. This path does not require Cloudflare R2, a Cloudflare Worker, an API token, a payment card, or billing authorization.

- GAMGAM Platform is a public GitHub repository.
- Each individual release asset must be smaller than 2 GiB.
- GitHub documents no total release-size limit and no release-asset bandwidth limit.
- Release assets are public. Never upload private, confidential, or unauthorized files.
- The app catalog accepts only HTTPS GitHub release download URLs whose repository and tag match the release page.
- A download action is shown only for a published entry with a supported platform, version, exact filename, positive size under 2 GiB, and a 64-character SHA-256 value.
- External applications require a documented redistribution permission reference before a hosted installer can appear.
- SHA-256 is an integrity reference, not malware scanning, code-signing verification, or a safety certification.

## Add an installer

1. Obtain a real distributable build from the app's source/build pipeline.
2. Create a published GitHub Release in the application's source repository and attach the installer as a release asset.
3. Verify the publisher, source, file, platform, and redistribution rights.
4. Record the release page URL, direct asset URL, exact filename, byte size, and SHA-256.
5. Add the release object to the app's `installers` array in `catalog.json` or `preview-catalog.json`.
6. Open a pull request. Foundation checks must pass before merging.

Example:

```json
{
  "platform": "android",
  "version": "1.0.0",
  "status": "published",
  "verificationStatus": "verified",
  "sourceRepository": "OWNER/REPOSITORY",
  "tag": "v1.0.0",
  "releaseUrl": "https://github.com/OWNER/REPOSITORY/releases/tag/v1.0.0",
  "downloadUrl": "https://github.com/OWNER/REPOSITORY/releases/download/v1.0.0/app.apk",
  "fileName": "app.apk",
  "sizeBytes": 12345678,
  "sha256": "64-character-hex-digest"
}
```

For an app not published by GAMGAM, also include `redistributionPermissionReference` with a durable reference to the publisher's explicit permission.

## NAKLA boundary

NAKLA remains an independent project. GAMGAM Play may list its web preview, but it must not build, sign, or upload an APK on NAKLA's behalf. A NAKLA installer can be listed only after the NAKLA publisher provides a real release asset and explicitly authorizes redistribution. No NAKLA credentials, database, or API are shared with GAMGAM.

## Legacy R2 Worker

The former R2 Worker source and tests remain in the repository as inactive legacy code for audit/history only. Do not create an R2 bucket, configure an R2 binding, create an R2 token, set `PLAY_ADMIN_TOKEN`, or deploy this Worker. The active Play UI does not call it.
