# GAMGAM Play — GitHub Releases publishing and verification

This is the free, public installer distribution path. It does not use R2, a paid storage service, a payment card, or billing authorization.

## Verify a real release asset

Use the manual GitHub Actions workflow named "Verify GAMGAM Play GitHub Release asset". It accepts a public owner/repository, a published release tag, the exact asset filename, and a supported platform.

The verifier:
1. Fetches release metadata from the GitHub REST API.
2. Rejects drafts, prereleases, tag mismatches, missing or duplicate assets, and assets not in the uploaded state.
3. Requires a direct GitHub Release asset URL matching the requested repository, tag, and exact filename.
4. Downloads the actual asset as a stream, accepts only HTTPS GitHub release download hosts, enforces the 2 GiB minus one byte limit, and checks downloaded byte count against GitHub asset metadata.
5. Calculates SHA-256 from the downloaded bytes and produces installer.json as a short-lived workflow artifact.

No GitHub token is required for public repositories. The workflow uses read-only repository permission and does not create a Release, upload an installer, change either project, or publish catalog metadata.

## Required inputs

- Repository: owner/repository
- Tag: exact published GitHub Release tag
- Asset name: exact filename attached to that release
- Platform: android, windows, macos, or linux
- Version: optional display version; defaults to the tag
- Permission reference: required for repositories other than gmalhmdy/GamGam-Platform; it must be an HTTPS reference documenting explicit redistribution permission.

The generated JSON can be reviewed and then added to the relevant application's installers array through a separate reviewed pull request. Do not copy metadata into the catalog before reviewing ownership, platform, version, and permission.

## Local use

    node scripts/gamgam-play/verify-github-release.mjs owner/repository v1.2.3 "installer.apk" android 1.2.3 https://publisher.example/permission

The command writes installer.json in the current directory and prints the same JSON to standard output.

## Safety and limitations

- GitHub Release assets are public. Only run this verifier for files authorized for public distribution.
- A successful checksum confirms the bytes downloaded during verification; it does not scan for malware, prove publisher identity, or certify the installer as safe.
- The verification result is time-specific. If an asset is replaced, rerun verification and compare the new digest before updating the catalog.
- The test fixture uses synthetic bytes and is not an installable APK. A real installer still must be supplied and reviewed.
- NAKLA remains an independent project. Its web preview is not an Android installer, and no NAKLA release is created by this workflow.
