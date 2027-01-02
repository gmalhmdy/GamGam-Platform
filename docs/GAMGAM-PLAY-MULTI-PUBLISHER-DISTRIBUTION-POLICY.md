# GAMGAM Play — Multi-Publisher Distribution Policy

**Status:** Proposed implementation baseline; requires review before merge.  
**Owner:** JAMALCO  
**Scope:** GAMGAM-owned applications, third-party publisher applications, and open-source applications.

## 1. Product direction

GAMGAM Play is a multi-publisher application discovery and distribution platform. It is not limited to GAMGAM products. It may list useful applications from independent companies, organizations, and individual developers, including open-source projects, subject to the trust and rights rules below.

This policy expands the earlier curated-directory scope. It does not make GAMGAM Play an unrestricted upload site. External applications may be discoverable through verified official links; package hosting is a separate, permission-gated capability.

## 2. Publisher and ownership classes

Every catalog entry must declare exactly one publisher class:

- `jamalco_owned`: an application owned by JAMALCO, including GAMGAM products.
- `third_party_authorized`: an application owned by an external publisher, with explicit written permission when GAMGAM Play hosts or redistributes its package.
- `open_source`: an application with a recorded project source and license. Open-source status alone does not automatically grant permission to repackage trademarks, bundled assets, or builds; comply with the exact license and project distribution terms.
- `official_link_only`: an external application listed with a verified publisher-controlled destination, where GAMGAM Play does not host or mirror the installer.

The catalog must display the actual publisher and must never imply that a third-party application is owned, developed, endorsed, or security-certified by JAMALCO.

## 3. Distribution methods

Each platform action must declare one of these delivery modes:

- `web_open`: open a verified official web application.
- `pwa_install`: offer browser-native PWA installation only when a valid manifest, service worker, HTTPS context, and installability are verified.
- `official_store`: open the publisher's official platform-store listing.
- `official_download_page`: open the publisher's verified official download page.
- `jamalco_release`: download an immutable JAMALCO-owned release asset from an approved distribution origin.
- `authorized_publisher_release`: download an immutable third-party package only when explicit redistribution permission and provenance are recorded.
- `open_source_release`: download a project release only when its license and redistribution terms permit the exact distribution, and the release source is verified.

A listing must not show a direct download/install action when its delivery mode is only a web or official-store link. The UI must label the action accurately; opening a publisher page must not be described as a GAMGAM-hosted download.

## 4. Supported platforms and installation expectations

- Android: APK distribution is allowed only for verified, signed packages with publisher ownership/permission and integrity metadata. Installation remains subject to Android's user-controlled package installation protections. Do not promise silent installation or automatic updates.
- iOS/iPadOS: use official App Store or publisher-authorized Apple distribution channels. Do not claim that a downloaded IPA can be installed through the general Play repository.
- Windows/macOS/Linux: provide verified official store/release links or authorized packages, with exact platform and architecture labels when known.
- Web/PWA: open the web app or offer the browser's native install flow only after installability checks. Do not fabricate an install prompt.
- Other platforms: show only when a verified destination and accurate platform instructions exist.

## 5. Trust, safety, and provenance gates

Before publication, record:
- Stable app ID, name, description, category, publisher name, and publisher class.
- Official publisher/project domain and the exact reviewed source URL.
- Supported platform and delivery mode for every action.
- Version/tag and release date only when confirmed by the source.
- Package filename, size, SHA-256, signing information where applicable, and immutable release URL for hosted binaries.
- License identifier and source location for open-source entries.
- Explicit permission reference for hosted third-party packages.
- Review timestamp, reviewer, and availability state.

Reject or disable entries with unclear publisher identity, suspicious redirects, misleading branding, unlicensed redistribution, missing required permission, mismatched package signatures, malformed files, or unverifiable sources.

Checksums establish file integrity, not malware-free status. Do not display antivirus, safety-certified, or publisher-verified badges unless a separate documented process actually supports the exact claim. Never invent ratings, download counts, versions, compatibility, or review results.

## 6. Submission and moderation

The initial implementation is operator-reviewed. No anonymous binary uploads, public self-service package publishing, or automatic acceptance of external submissions.

A future publisher portal may be designed separately with verified publisher identity, terms, moderation, abuse reporting, takedown handling, and explicit owner approval. This document does not authorize that portal or public upload endpoints.

Provide a way to report broken, impersonating, infringing, or suspicious listings. Maintain a documented review and removal process.

## 7. Catalog and technical boundaries

Keep catalog metadata separate from binary distribution. Store only the minimum metadata needed for discovery and delivery. Never collect passwords, one-time codes, recovery codes, payment details, precise location, or unnecessary device identifiers.

Keep third-party packages isolated from GAMGAM application builds. Do not re-sign, modify, wrap, or repackage external binaries unless the publisher explicitly authorizes the exact operation and the legal/security review approves it.

All distribution origins must be HTTPS, immutable per release, and controlled through an allowlisted delivery configuration. Reject arbitrary user-supplied URLs to prevent open redirects and server-side request forgery. Validate path, content type, file signature, size, and digest before publication. Do not expose private storage buckets or admin secrets.

## 8. Ownership, revenue, and costs

JAMALCO owns and operates GAMGAM Play, its code, catalog infrastructure, and platform revenue. Third-party applications remain the property of their respective publishers. Any commercial placement, revenue share, paid listing, subscription, payment collection, or payout requires separate written terms and explicit owner approval.

Implementation starts with free/open-source tooling and existing approved infrastructure. No paid storage, CDN, hosting, scanning service, billing activation, payment card, production secret, DNS change, public upload endpoint, or production deployment is authorized by this policy. GitHub Releases may be used only for public assets whose redistribution is authorized and whose publication is independently reviewed. Do not treat a free allowance as a guarantee of zero cost.

## 9. Release gates

A feature is not complete merely because its code or documentation is merged. Before enabling public distribution:
1. Unit and security tests cover publisher classes, delivery modes, permissions, unsafe URLs, package metadata, and disabled/unavailable states.
2. Browser tests verify that each button matches the actual delivery mode and never mislabels an official link as a direct download.
3. Real test assets are supplied by the owner/publisher and their rights are documented; synthetic fixtures are never presented as installable apps.
4. Platform-specific install behavior is tested on supported devices.
5. The distribution origin, cost exposure, privacy, abuse response, and rollback plan are reviewed.
6. Owner explicitly approves any production activation or external cost.

## 10. Relationship to existing GAMGAM Play decisions

This policy broadens the product from a GAMGAM-plus-curated-external directory into a multi-publisher platform while retaining operator review and rights controls. It does not override the existing rule that third-party installer hosting requires explicit permission. It does not authorize R2 or any paid service, and it does not change DNS, Cloudflare resources, production Workers, secrets, or deployment settings.

The earlier catalog-only and GitHub Release foundations remain valid as delivery modes. They must be extended only through reviewed changes and passing tests.
