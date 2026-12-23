# GAMGAM Play — GitHub Releases publishing checklist

This is the free, public installer distribution path. It replaces the inactive R2 upload flow.

## Before publishing

- [ ] Confirm the file is a real installer for the stated platform.
- [ ] Confirm the source repository and publisher.
- [ ] Confirm the file is safe to publish publicly.
- [ ] For third-party apps, obtain explicit redistribution permission and record its reference.
- [ ] Calculate SHA-256 and exact file size in bytes.
- [ ] Keep each asset below 2 GiB.

## Release and catalog

- [ ] Create a published GitHub Release in the app's source repository.
- [ ] Attach the exact installer file to the release.
- [ ] Copy the release page URL and direct asset URL.
- [ ] Add a complete object to the app's `installers` array in its catalog.
- [ ] Open a pull request and wait for all foundation/security checks.
- [ ] Verify the public download URL and checksum before marking the work complete.

## Required release object

See `apps/gamgam-play-distribution/README.md` for the JSON shape. The validator requires a published state, verified status, supported platform, matching GitHub repository and exact release tag, exact filename, SHA-256, and file size. Third-party entries additionally require `redistributionPermissionReference`.

## Important

GitHub Releases assets are public. This flow has no automatic malware scanner. A checksum only helps detect file changes; it does not certify the file as safe. NAKLA remains independent, and its web preview is not an Android installer.
