# GAMGAM Play — UX and Navigation Foundation

**Status:** Proposed product design foundation; not a production implementation or launch approval.
**Related decision:** [GAMGAM Play Product Charter](GAMGAM-PLAY-PRODUCT-CHARTER.md).
**Proposed route:** `/play/` (subject to repository routing and deployment verification).

## 1. Product experience

GAMGAM Play is a focused catalog for discovering GAMGAM applications and opening their verified official destinations. It is not an APK repository, app installer, payment storefront, or public third-party marketplace.

The experience must answer four questions before a user leaves Play:
1. What does this application do?
2. Who publishes and maintains it?
3. Which device/platform can use it?
4. Where is its verified official destination?

Browsing is available without sign-in. No account, profile, device fingerprint, precise location, or usage history is required for the initial catalog.

## 2. Information architecture

### Main catalog
- GAMGAM Play identity and a short explanation of the catalog.
- Search field that searches only the catalog's verified entries.
- Simple category filters (e.g. Search & Discovery, Help & Learning, Social, Video, AI, Account, Utilities).
- Application cards with name, short description, publisher, app type, supported platforms, and availability.
- A clear action: **Open official app** when a destination is verified; otherwise **Not available yet**.
- A visible report-a-listing-problem route.

### Application detail
- Application name and concise purpose.
- Publisher identity: GAMGAM / JAMALCO initiative.
- App type: Web, PWA, Android, iOS, or Desktop.
- Supported platforms and languages, only when confirmed.
- Verified official destination(s), each labeled by platform.
- Version, release date, and release notes only when verified.
- Last verification date and source/maintainer record.
- Availability state and plain-language reason when unavailable.

### Navigation
- Play has its own route and identity.
- GAMGAM Main may link to Play; Main remains the shared ecosystem portal.
- A return link leads to GAMGAM Main.
- Play does not embed or take ownership of Search, Help, Share, Video, AI, or Account functionality.
- Shared sign-in may be added through GAMGAM Account later; it is not required to browse.

## 3. Initial catalog population rule

Do not populate the catalog by assuming that all planned applications have working public builds.

At the time of this design, the repository confirms a published Main portal and a Help route. The other application destinations must be checked against the actual repository and deployed site before being listed as available. Until verified, show a neutral **Coming soon / Not available yet** state without a download button.

Initial verified candidates to validate before implementation:
- GAMGAM Search — Main portal/search experience; describe its current limits honestly (not a full web index).
- GAMGAM Help — existing Help route; retain its draft/pilot status until its content acceptance gate is complete.

GAMGAM Share, Video, AI, and Account must not be represented as downloadable or production-ready unless a real official destination and release are verified.

## 4. Catalog data contract

Each catalog record should use a stable, provider-neutral structure:

| Field | Requirement |
|---|---|
| `id` | Stable lowercase identifier |
| `name` | Required display name |
| `summary` | Short factual description |
| `category` | Controlled category |
| `publisher` | Required publisher identity |
| `appType` | web, pwa, android, ios, desktop |
| `platforms` | Only confirmed supported platforms |
| `languages` | Only confirmed languages |
| `destinations` | Zero or more platform-labeled official URLs |
| `version` | Optional; only verified |
| `releasedAt` | Optional; only verified |
| `releaseNotesUrl` | Optional official URL |
| `availability` | available, preview, coming_soon, unavailable |
| `verification` | status, checkedAt, source, reviewer |
| `updatedAt` | Catalog record update timestamp |

A destination must not be actionable unless its verification status is `verified`, it uses HTTPS, and its host matches the approved publisher/platform destination record. Never accept an arbitrary URL from user input as an official app link.

## 5. Card and detail behavior

- Cards must show availability in text, not color alone.
- Do not display star ratings, download counts, “most popular”, security badges, or ranking claims without a verified source and a separately approved policy.
- Avoid promotional urgency, dark patterns, autoplay, and advertising.
- External destinations open with an explicit indication that the user is leaving GAMGAM Play.
- Missing metadata is omitted or labeled “Not provided”; it is never guessed.
- Broken or suspicious destinations can be reported without requiring sign-in.

## 6. Visual and accessibility direction

- Arabic-first with correct RTL layout; English names remain left-to-right where appropriate.
- Mobile-first responsive layout that works on small Android screens and desktop.
- Reuse GAMGAM's established navy/gold identity only through existing design tokens after confirming their current source; do not introduce a competing palette.
- High-contrast text, visible focus, semantic headings, keyboard-operable controls, descriptive link labels, and accessible status text.
- Lightweight pages: no autoplay media, large hero video, unnecessary animation, or heavy third-party scripts.
- Provide useful empty, loading, offline, and error states.

## 7. Trust, privacy, and safety

- Link to official publisher destinations or official platform stores only.
- No APK hosting, mirroring, sideloading instructions, or package redistribution in the first release.
- No third-party developer uploads or developer accounts.
- No sign-in requirement, payment collection, advertising, tracking pixels, or analytics SDK in the first release.
- Do not ask for passwords, one-time codes, recovery codes, payment details, or unnecessary permissions.
- Provide a clear report path and an owner responsible for reviewing reports before public launch.

## 8. Proposed delivery slices

1. **Catalog audit:** inventory real GAMGAM app destinations and classify each as verified, preview, coming soon, or unavailable.
2. **Content contract:** create a small checked-in catalog manifest and validation rules; avoid a database or paid content service until there is a demonstrated need.
3. **Private preview UI:** build the catalog and detail views from verified records only; add responsive, RTL, accessibility, link-validation, and missing-metadata tests.
4. **Acceptance review:** manually verify every outbound destination on Android and desktop, check slow-network behavior, and confirm Help's draft status is not overstated.
5. **Release proposal:** submit a separate PR for production UI and deployment changes. Public release requires explicit approval after acceptance checks.

## 9. Decisions intentionally left open

- Final route and whether the static Pages deployment needs a route-specific build adjustment.
- Final category names and iconography.
- Whether a detail view is a dedicated route or an in-page accessible panel.
- Final catalog maintainer and report destination.
- Whether a manifest is enough or a content-management workflow is later justified.

No production UI, deployment, paid service, package hosting, or third-party marketplace is authorized by this design document.
