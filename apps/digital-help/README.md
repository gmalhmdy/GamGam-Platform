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

- Responsive Arabic landing page and six topic entry points.
- A first Wi-Fi troubleshooting guide adapted from `docs/DIGITAL-HELP-WIFI-GUIDE.md`.
- The other five topics are explicitly marked as in preparation; they do not pretend to be complete guides.
- No sign-in, feedback collection, analytics, cookies, backend, or personal-data collection.
- Official support links open separately from GAMGAM.

## Verification limits

This is an initial implementation, not a public production release. It still needs browser/device testing on representative Android phones, content review, accessibility checks, and a verified hosting/deployment decision. The Wi-Fi guide remains a draft until the real-device and router checks in the source document are completed.
