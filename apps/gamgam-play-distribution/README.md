# GAMGAM Play Distribution API — restricted R2 foundation

This Worker is an operator-managed installer repository for GAMGAM-owned applications and third-party packages only when explicit redistribution permission is recorded. It is not an open marketplace.

## Current state
- Source code and a Wrangler template only.
- No R2 bucket has been created or bound.
- No API token or `PLAY_ADMIN_TOKEN` secret exists in this repository.
- No Worker has been deployed.
- The Worker reports `not_ready` until the private R2 binding exists.
- The admin page is included at `/play/admin/`; it requires the operator to enter the Worker URL and admin token manually. The token is held in page memory only.

## R2 configuration — do not activate automatically
1. Use R2 **Standard** storage only. Do not select Infrequent Access.
2. Create a private bucket only after checking the account billing state and confirming the free allowance.
3. Bind the bucket as `PLAY_INSTALLERS` using this template.
4. Set the Worker secret `PLAY_ADMIN_TOKEN` through Cloudflare's secret interface. Never commit it or put it in Pages JavaScript.
5. Set `ALLOWED_ORIGIN` to the exact GAMGAM Pages origin.
6. Keep public bucket access disabled. All public downloads must pass through the Worker.
7. Verify health, upload a test fixture, publish it, download it, and verify SHA-256 before adding any real application build.

Cloudflare's published R2 Standard free allowance is 10 GB-month storage, 1 million Class A operations, and 10 million Class B operations per month. Egress is free. Usage above those allowances can be billed. The free allowance is not a hard usage cap. Therefore the Worker is intentionally not provisioned or deployed by this change. An owner-controlled stop/monitoring procedure is required before activation.

## API
- `GET /health` — reports storage and admin configuration state.
- `GET /api/play/v1/catalog` — lists published apps and published releases only.
- `GET /api/play/v1/download/:appId/:version/:platform` — streams a published package as an attachment.
- `POST /admin/apps/:appId` — create/update application metadata. Requires `Authorization: Bearer <PLAY_ADMIN_TOKEN>`.
- `POST /admin/apps/:appId/publish` or `/unpublish` — publish or hide the app listing.
- `PUT /admin/apps/:appId/releases/:version/:platform?filename=...` — upload an immutable draft package.
- `POST /admin/apps/:appId/releases/:version/:platform/publish` or `/unpublish` — publish/hide a release.

Supported installer formats in this initial implementation:
- Android: APK
- Windows: EXE, MSI
- macOS: DMG, PKG
- Linux: DEB, RPM, AppImage

iOS remains an official App Store / publisher destination; IPA direct installation is not offered. Maximum upload size is 100 MiB.

## Safety limitations
- The Worker checks filename extension, file signature, size, and SHA-256. These are format/integrity checks only.
- No antivirus, malware sandbox, code-signing verification, publisher certificate validation, or legal rights verification is performed automatically.
- Every package must be manually reviewed and its ownership/provenance documented. For external packages, a permission reference is mandatory.
- A release is stored as a draft and cannot be downloaded until an operator explicitly publishes it.
- Do not upload NAKLA or another publisher's binary without a distributable build and documented redistribution rights. NAKLA remains an independent project; no NAKLA credentials, database, or API are used.

## Operational boundaries
- No billing, paid tier, public bucket, or production deployment is enabled by these files.
- R2 free tier does not prevent overage charges. Do not enable production until Cloudflare account controls and an owner-approved usage cap/alert procedure are confirmed.
- No iOS or app-store signing / automatic update support is implied.
