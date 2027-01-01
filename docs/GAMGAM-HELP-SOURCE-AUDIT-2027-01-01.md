# GAMGAM Help — source audit (2027-01-01)

## Scope and decision

This audit covers the five existing draft guides in `apps/digital-help` and the separate Security Center. It is a source/link review, not a content approval or device acceptance report.

**Result:** The official Google/Android support pages linked by the current drafts were located and checked against their current support content on 2027-01-01. The Xiaomi support link is a manufacturer support destination and remains a secondary, device-specific reference. All guides remain drafts until representative Android device testing, accessibility review, and final editorial approval are recorded.

## Source checks

| Guide | Official source | Review result |
|---|---|---|
| Wi-Fi | [Android: connect to Wi-Fi](https://support.google.com/android/answer/9075847) | Located; confirms Settings → Network & internet → Internet and notes some steps vary by Android version. |
| Wi-Fi / mobile data | [Android: fix internet connection problems](https://support.google.com/android/answer/2651367) | Located; supports basic restart, Wi-Fi/mobile-data switching, mobile-data checks, and airplane-mode reset. |
| Mobile data | [Android: fix internet connection problems](https://support.google.com/android/answer/2651367) | Located; confirms mobile data, signal indicator, coverage, and contacting carrier when unresolved. |
| App downloads | [Android: download apps](https://support.google.com/android/answer/9457058) | Located; recommends Google Play and describes Play Protect safeguards. |
| App downloads / safety | [Google Play Protect](https://support.google.com/accounts/answer/2812853) | Located; confirms harmful-app checks, warnings, and possible disabling/removal. |
| App updates | [Google Play: update Android apps](https://support.google.com/googleplay/answer/113412) | Located; confirms profile → Manage apps & device → Updates available → Update / Update all. |
| App downloads troubleshooting | [Google Play: basic download troubleshooting](https://support.google.com/googleplay/answer/14122894) | Located; current basic troubleshooting page covers connectivity, storage, system updates, and restart. The older link previously used by the guide was replaced with this current page. |
| Browser | [Chrome: connection and loading errors](https://support.google.com/chrome/answer/6098869?co=GENIE.Platform%3DAndroid) | Located; confirms checking the URL, refreshing, and distinguishing one-site from multi-site failures. |
| Browser data | [Google: clear cache and cookies on Android](https://support.google.com/accounts/answer/32050?co=GENIE.Platform%3DAndroid) | Located; confirms deleting browsing data can change site settings and may require signing in again. |
| Video playback | [YouTube: troubleshoot streaming and video issues](https://support.google.com/youtube/answer/10232409?co=GENIE.Platform%3DAndroid) | Located; confirms retrying, changing network, updating/restarting the app, and checking another supported device. |
| Security Center | [Google Play Protect](https://support.google.com/googleplay/answer/2812853) and [Google Account Security](https://myaccount.google.com/security) | Located; the Center correctly describes itself as a local checklist, not an antivirus scan or malware-removal tool. |

## Editorial and safety findings

- The five guide topics are useful for a narrow Android-first pilot, but remain explicitly marked as drafts.
- The sixth sign-in/account-recovery topic remains a placeholder. Do not add account-recovery procedures that ask users for passwords, verification codes, recovery codes, identity documents, or payment details.
- Keep the current safe escalation language: contact the carrier, device maker, app publisher, or service provider through its official support route when basic checks fail.
- Keep advanced network changes, router factory reset, APN/DNS/Proxy edits, and destructive account/device actions out of beginner instructions.
- Keep the Wi-Fi guide's canonical source in `apps/digital-help/wifi-guide.js`; do not duplicate its maintained content in another runtime file.
- No device testing is claimed by this audit. Android menu names vary by manufacturer and OS version; representative device testing is still required.
- No feedback collection, analytics, account collection, paid service, or new data collection is authorized or introduced by this audit.

## Remaining Phase A / Phase C gates

1. Test the guides on representative Android devices and record manufacturer/model and Android version without collecting personal identifiers.
2. Verify the Wi-Fi router restart instructions on a controlled router owned by the tester or used with explicit permission.
3. Complete keyboard, screen-reader, focus-return, contrast, and narrow-screen accessibility review.
4. Recheck every source link before a public pilot and maintain a dated review record.
5. Keep all guides in draft state until these checks and editorial approval are complete.
