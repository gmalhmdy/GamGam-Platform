# GAMGAM Digital Help — Wi-Fi guide review record

**Status:** Editorial review record only. The maintained guide content lives in `apps/digital-help/wifi-guide.js`.
**Audience:** Android phone users in Egypt.
**Publication state:** Draft for review; not an approved support instruction.

## Source-of-truth rule

Do not maintain a second copy of the Wi-Fi guide in this document. The application loads the canonical HTML string from `apps/digital-help/wifi-guide.js` before `app.js`. This file records review requirements and evidence only, preventing the app and documentation from silently drifting apart.

## Review checklist

- [x] Separate Wi-Fi guide source file used by the application.
- [x] Arabic content and right-to-left page shell retained.
- [x] External support links in the guide open in a new tab with `noopener noreferrer`.
- [x] Re-open every official support link and confirm it still describes the linked issue (checked 16 December 2026).
- [ ] Follow the steps on at least one physical Android phone; record manufacturer and Android version.
- [ ] Test router restart instructions on at least one router model, without using factory reset.
- [ ] Confirm menu names and expected results with the device test.
- [ ] Record reviewer, review date, and any device-specific limitations before approval.

## Safety boundaries

- Never ask the user for a Wi-Fi password, one-time code, or account credential.
- Do not instruct users to press router Reset or change DNS, Proxy, IP, WAN, or other advanced settings by guesswork.
- Do not recommend factory reset as an early troubleshooting step.
- Distinguish a phone-side problem from a router or internet-provider outage.
- Escalate unresolved router/provider issues to the network owner or internet provider.

## Source recheck evidence — 16 December 2026

The four linked publisher pages were reopened and their subjects matched the guide: Android general internet troubleshooting, Android Wi-Fi connection help, Pixel Wi-Fi troubleshooting, and Xiaomi Wi-Fi connectivity troubleshooting. These sources support general checks and escalation, but do not replace testing on other manufacturers' devices. The guide's hands-on Android and router checks remain incomplete.

## Automated verification limits

The repository tests check that the canonical source loads before the app and that its external links carry safe target/rel attributes. They do not prove that the troubleshooting steps are correct on every Android device, that external pages remain current, or that the guide is approved for public use.
