# GAMGAM Play trusted app catalog and downloads

## Purpose
GAMGAM Play is an independent application and game discovery storefront within the GAMGAM ecosystem. The storefront may list GAMGAM-owned products and carefully reviewed third-party software.

## Download model
- GAMGAM Play links users to the publisher's official HTTPS download or product page.
- The first release does not mirror, proxy, repackage, sign, or host third-party APK, EXE, MSI, DMG, ZIP, or other installer files.
- A button labelled "صفحة التنزيل الرسمية" means the user is opening the publisher page. It does not claim that a binary download has started inside GAMGAM.
- The publisher page is responsible for device-specific package selection, licensing, update delivery, and installation instructions.
- No third-party app is listed as verified unless its page hostname matches the reviewed publisher hostname and its URL uses HTTPS.

## Initial reviewed publisher pages
| Product | Publisher | Official page | Platforms shown by publisher |
|---|---|---|---|
| Telegram | Telegram | https://telegram.org/apps/download | Android, iOS, Windows, macOS, Linux, Web |
| Signal | Signal Messenger, LLC | https://signal.org/ar/download/ | Android, iOS, Windows, macOS, Linux |
| VLC | VideoLAN | https://www.videolan.org/vlc/ | Android, iOS, Windows, macOS, Linux |
| Mozilla Firefox | Mozilla | https://www.firefox.com/en-US/download/windows/ | Android, iOS, Windows, macOS, Linux |

The platform list is descriptive metadata based on publisher download pages, not a promise that every version is compatible with every device or available in every country.

## Review and maintenance
Before adding or refreshing an entry:
1. Open the publisher's own site, not a third-party download directory or search-ad result.
2. Confirm publisher identity, HTTPS, hostname, supported platforms, and the current official download destination.
3. Store the exact reviewed page and its hostname in `store-catalog.json`.
4. Keep the visible action pointed to that publisher page. Do not invent direct binary URLs, version numbers, file sizes, ratings, download counts, or update dates.
5. Remove or disable an entry if its publisher page changes, becomes unavailable, or cannot be independently confirmed.

## GAMGAM-owned products
The internal GAMGAM catalog remains separate from third-party software entries. Preview and coming-soon applications must not receive an actionable open/download button until their own public destination is deployed and verified.

## Games
GAMGAM-created browser games may be played directly from GAMGAM Play. Downloadable game packages and third-party game listings require their own publisher/source review and are not implied by browser-play availability.


## Restricted installer repository — implementation decision (2026-12-23)
- GAMGAM Play may host only GAMGAM-owned builds or third-party packages with documented publisher permission and provenance. This is an operator-managed distribution channel, not an open marketplace.
- No anonymous uploads, public developer accounts, or user-submitted binaries.
- R2 Standard is the only allowed storage class for the initial implementation. The current published free allowance is 10 GB-month storage, 1 million Class A operations, and 10 million Class B operations per month; egress is free. Any use above the allowance can incur charges, so deployments must remain disabled until usage caps/alerts and owner approval are in place.
- The Worker must keep the R2 bucket private. Do not enable public bucket access. Downloads pass through the Worker and are exposed only for published releases.
- Admin writes require a server-side secret; never place it in browser JavaScript, repository files, or public Actions variables.
- Each release is immutable by app/version/platform. Record filename, byte size, SHA-256, upload time, publication time, publisher, and permission/provenance reference.
- Enforce an allowlist of package formats, file-size limit, filename sanitization, and file-signature checks. These checks establish basic format/integrity only; they are not antivirus scanning or a safety certification.
- iOS distribution remains an official App Store / publisher link. Do not present an IPA as directly installable through this repository.
- Keep GAMGAM Play metadata and package infrastructure separate from NAKLA's APIs, accounts, databases, credentials, and infrastructure. NAKLA can be a test entry only after its owner provides a distributable Android build and confirms redistribution rights.
- Initial implementation limit: 100 MiB per file. Larger packages require a separately reviewed multipart-upload design.
- R2 bucket creation, API token creation, secrets, production bindings, and deployment require a separate explicit owner action after the free-tier usage and billing behavior are reviewed.
