# GAMGAM Play — Product Charter

**Status:** Approved direction for product discovery and foundation planning; installer distribution foundation is authorized for implementation, but not production activation or release.
**Product family:** GAMGAM, a JAMALCO initiative.
**Positioning:** From Egypt to the world.

## 1. Product decision

GAMGAM Play is a proposed **seventh independent top-level GAMGAM application**. It is distinct from GAMGAM Main, GAMGAM Search, GAMGAM Help, GAMGAM Share, GAMGAM Video, GAMGAM AI, and GAMGAM Account.

GAMGAM Main remains the shared entry portal; it is not counted as an application. GAMGAM Play is not a rename or sub-section of GAMGAM Video, and it is not intended to replace Google Play or Apple's App Store.

The product is a curated application discovery directory for both GAMGAM-owned applications and selected external applications from established publishers. External entries link only to verified official publisher pages or official platform stores. This is not an open developer marketplace. Installer hosting is restricted to GAMGAM-owned applications and third-party publishers for whom explicit redistribution permission and provenance are recorded; public self-service uploads and developer accounts are not allowed.

## 2. Initial release boundary

The first release should:
- Present all catalog entries in a visual, responsive icon grid so users see the applications immediately and choose by tapping an app icon; show concise details when an icon is opened.
- Include the GAMGAM-owned application portfolio and a broad, curated selection of external applications (communication, social, banking, security, updates, productivity, education, media, maps, development, and other useful categories).
- Show each app's publisher, supported platforms, availability, and official destination only when verified.
- Link to verified official web applications and, where available, official platform-store listings.
- Clearly distinguish a web app, a progressive web app, and a native mobile application.
- Show release notes and the date/version of the latest verified update when that information is available.
- Work in Arabic and RTL first, remain responsive on phones and desktop, and stay lightweight on slower connections.
- Provide a visible route to report a broken or suspicious listing.

The first release is a catalog and trusted launch/discovery surface. It must not imply that GAMGAM operates an Android package repository, app-signing service, automatic updater, or iOS distribution channel unless those capabilities are separately implemented and verified.

## 3. External applications — curated listings only

GAMGAM Play may list selected third-party applications from their established publishers in the initial catalog. These are directory listings, not apps owned by GAMGAM and not a public developer marketplace. Before adding an external listing, verify:
- Publisher identity and official domain/store destination.
- HTTPS destination validation and a recheck process for broken or changed links.
- Clear separation between GAMGAM-owned products and external publisher products.
- No unsupported claims about malware scanning, ratings, popularity, downloads, versions, or security.
- A way to report a broken or suspicious listing.

No anonymous or public third-party uploads, public developer accounts, APK mirrors, or redistribution without documented ownership/permission are authorized. A restricted operator-managed package repository may host approved GAMGAM-owned builds and explicitly authorized publisher packages after provenance, format, integrity, and legal checks.

## 4. Relationship to other GAMGAM applications

- **GAMGAM Account** may provide a shared sign-in capability later, but browsing the initial catalog should not require registration.
- **GAMGAM Main** may link to Play as an independent application.
- **GAMGAM Search** may discover Play pages but does not own the catalog.
- **GAMGAM Help** may explain safe installation and updates, while Play owns its catalog metadata.
- **GAMGAM Video** remains a separate video product. Play may list it as an application.
- **GAMGAM Share** and **GAMGAM AI** remain independent applications and may be listed when their official destinations are verified.

Shared identity, design tokens, localization, telemetry, and security controls must be consumed through documented contracts; they must not erase Play's product boundary or create unnecessary shared dependencies.

## 5. Trust and distribution rules

- Never host, mirror, or redistribute an application package without confirming ownership, permission, and a safe distribution process.
- Prefer links to official publisher destinations and official platform stores.
- Never present an unverified download as safe or official.
- Do not fabricate ratings, download counts, security badges, version numbers, or update dates.
- Make unavailable metadata explicit rather than guessing.
- Do not ask users for passwords, one-time codes, recovery codes, or payment details.
- Do not add advertising, paid placement, subscriptions, or payment collection without a separate explicit approval.
- Respect Google Play, Apple, browser, operating-system, copyright, privacy, and applicable local requirements.

## 6. Architecture principles

GAMGAM Play should have its own application route, user journeys, catalog domain model, tests, release criteria, and operational documentation. It may initially share the existing repository and hosting foundation; independence does not require a separate repository, database, server, or paid service on day one.

Keep catalog data structured and provider-neutral. Suggested initial fields:
- Stable application identifier and display name.
- Short description and category.
- GAMGAM publisher identity.
- Application type: web, PWA, Android, iOS, or desktop.
- Official destination URL(s), each labeled by platform and verified status.
- Current version and release date only when confirmed.
- Supported languages and platform requirements.
- Last verification timestamp and reviewer/source.
- Availability state and a short reason when unavailable.

Do not collect user profiles, device identifiers, precise location, or usage histories for the initial catalog unless a documented need and privacy review justify them.

## 7. Delivery phases

1. **Foundation:** approve this charter, map the current six application destinations, define the catalog schema and navigation.
2. **Catalog experience:** show GAMGAM-owned products and selected external publisher listings in a mobile-first icon grid; add accessible details, filters, and tests for links, labels, icons, status, and missing metadata.
3. **Initial public release:** verify all destinations, security and privacy notices, mobile usability, and deployment; publish only after acceptance checks pass.
4. **Catalog expansion:** add further external publisher listings only after official-source verification, category review, link checks, and safety review. This does not authorize developer uploads or package hosting.

## 8. Acceptance criteria for the initial release

- Play is visibly and functionally separate from Main and Video.
- Every listed app has a verified official destination or is clearly marked as not yet available.
- Platform and app type are clear before a user follows a download link.
- No unverified package is hosted or promoted.
- No fabricated ratings, counts, version data, or security claims appear.
- Arabic RTL, responsive layout, keyboard/accessibility basics, and low-bandwidth behavior are checked.
- Automated tests pass and the deployed destination is manually verified.
- Known limitations and the responsible maintainer are documented.

## 9. Decisions still required before implementation

This charter records the agreed direction, not every implementation choice. The following remain open for evidence-based design:
- Final public route and visual identity.
- How the curated external publisher list is expanded and periodically reverified.
- Exact platform coverage based on which GAMGAM apps actually have distributable builds.
- Support and incident-reporting ownership.
- Any external service, analytics, storage, or recurring cost.

**R2 Standard implementation may be prepared against its published free allowance only. No bucket, API token, secret, billing setting, paid tier, or production deployment is activated by this document. Usage beyond the free allowance is not authorized. Package hosting remains disabled until the owner completes the Cloudflare setup and confirms the cost controls.**
