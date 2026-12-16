# GAMGAM Digital Help

A dependency-free, Arabic-first, right-to-left static web application for the first GAMGAM pilot.

## Run locally

Open `index.html` in a modern browser. No package installation, account, database, API key, or paid service is required.

For a local HTTP preview, run from the repository root:

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000/apps/digital-help/`.

## Current implementation

- Responsive Arabic landing page with six topic entry points.
- Five topic guides currently contain draft content in the application: Wi-Fi, mobile data, official app downloads, app updates, and browser/search/video troubleshooting.
- The sixth topic, safe sign-in and account recovery, is a placeholder and remains in preparation.
- All five existing guides are explicitly marked as drafts for review, not approved instructions.
- The Wi-Fi guide also exists as a separate document at `docs/DIGITAL-HELP-WIFI-GUIDE.md`; the embedded application copy and document must be reconciled before either is treated as the maintained source of truth.
- No sign-in, feedback collection, analytics, cookies, backend, or personal-data collection.
- Official support links open separately from GAMGAM.

## Verification limits

This is an initial implementation, not a public production release. The guides still need source/link revalidation and representative Android device testing; the Wi-Fi guide also needs the documented router check. Accessibility review, feedback handling, operational ownership, and verified deployment are not complete.
