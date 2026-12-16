# GAMGAM Digital Help — Pilot Acceptance Criteria

**Status:** Pilot scope and acceptance criteria are drafted. An initial static application scaffold and five draft guides exist, but guide approval, complete pilot validation, and production readiness are not complete.
**Audience:** Android phone users in Egypt, especially people who need clear, beginner-friendly Arabic instructions.
**Language and layout:** Arabic first, Egyptian-friendly wording, right-to-left, mobile first.
**Cost boundary:** No paid provider, subscription, or recurring service is approved by this document.

## 1. Pilot purpose

Help a user identify a common phone, app, Wi-Fi, or internet-use problem and follow safe steps they can perform themselves. Be honest when the issue is outside the phone and must be referred to the internet provider or app publisher.

## 2. First six guide topics

1. **Wi-Fi connection:** The phone cannot find a network, connect, or stay connected.
2. **Mobile data and internet checks:** Mobile data appears enabled but websites or apps do not load.
3. **Official app downloads:** Find the app's official store listing or publisher website and avoid fake apps and unknown APK files; do not assume one app store is available or suitable for every device or country.
4. **App update problems:** An app will not update or the store reports an error.
5. **Browsers, search engines, and video platforms:** Common loading, searching, browsing, and playback problems across services. Google Chrome, Google Search, and YouTube may appear as examples, not as the only supported services or the foundation of GAMGAM.
6. **Safe sign-in and account recovery:** Basic sign-in checks and directions to the service's official recovery process.

These are topic boundaries, not a claim that every possible device or error has already been diagnosed.

## 3. Required structure for every guide

Every published guide must include:
- A plain-language title describing the problem.
- A short symptom check so the user can choose the relevant guide.
- Device/app prerequisites, where relevant.
- Numbered steps, one action per step, using labels a user can find on an Android phone.
- The expected result after each important step.
- A safe way to stop or undo a step when applicable.
- A clear escalation route when the checks do not resolve the issue.
- The date last reviewed and links to the relevant official support source(s).

Do not publish device-specific menu paths as universal. Identify Android/version or manufacturer differences when they materially change the steps.

## 4. Acceptance criteria by topic

### Guide 1 — Wi-Fi
- Distinguishes Wi-Fi being off, a missing network, a wrong-password message, and a connected network with no internet.
- Starts with reversible phone-side checks.
- Does not tell users to factory-reset a phone or router as an early step.
- Explains that an outage, router fault, or provider fault may need the network owner or ISP.

### Guide 2 — Mobile data and internet
- Checks airplane mode, mobile data, signal, and whether the issue affects one app or multiple services.
- Avoids asking the user to change APN or advanced network settings without a device/provider-specific official source.
- Does not claim GAMGAM can repair carrier infrastructure or bypass restrictions.
- Directs suspected account, package, SIM, coverage, or outage issues to the mobile operator.

### Guide 3 — Official app downloads
- Directs users to the relevant official app store or the app publisher's official website/store listing, based on the device and region.
- Gives users a way to verify the app publisher before installing.
- Warns against modified/cracked apps, unsolicited download links, and unknown APK files.
- Never hosts or distributes app installation packages in this pilot.

### Guide 4 — App update problems
- Separates common storage, connectivity, pending-download, and compatibility checks.
- Warns before any step that may remove local app data; clearing storage/data is not presented as a harmless first step.
- Uses official store guidance for store-specific errors.
- Does not promise that an update will be available for every device.

### Guide 5 — Browsers, search, and video services
- Identifies whether the problem is in one app, one website/video, or the wider connection.
- Uses safe, reversible checks before suggesting clearing data, reinstalling, or changing account settings.
- Links to the relevant service's official help pages for service-specific errors. Google, YouTube, and Chrome may be used as examples when relevant, but must not be treated as the only supported services.
- Does not suggest unofficial modified clients or bypass methods.

### Guide 6 — Safe sign-in and account recovery
- Offers basic checks such as account spelling, connection, app version, and device date/time where relevant.
- Directs recovery to the service's official account-recovery page.
- Explicitly tells users never to send passwords, one-time codes, recovery codes, or payment details to GAMGAM or another person claiming to help.
- Makes clear that GAMGAM cannot log in, recover, or take control of an account for the user.

## 5. Feedback and reporting acceptance criteria

- Feedback is optional; reading a guide does not require registration.
- The form asks only for the guide/topic, whether it helped, and an optional description of the step that failed.
- It warns users not to include passwords, verification codes, phone numbers, account identifiers, or private screenshots.
- It does not request precise location, identity documents, or payment details.
- Before implementation, decide where reports go, who reviews them, and how long they are retained. Do not collect reports until that route and privacy notice are in place.

## 6. Experience and accessibility checks

- Arabic text is right-to-left and readable on a narrow Android screen without horizontal scrolling.
- Main actions and steps are easy to tap and distinguish.
- Instructions use short sentences and explain technical terms in Arabic.
- The essential guide text remains readable on a slow mobile connection; avoid heavy media as a requirement.
- A user can reach a relevant topic from the help landing page without signing in.
- Pages show clear states for missing pages, unavailable links, and unresolved problems.

## 7. Verification checklist before publishing a guide

A guide passes review only when:
- [ ] Its steps have been checked against current official support documentation.
- [ ] Links open the intended official source and do not redirect to an unrelated download.
- [ ] A reviewer has followed the steps on a representative Android phone, or clearly documented any device/version limitation.
- [ ] Risky or irreversible actions are excluded or prominently explained with safer alternatives first.
- [ ] The expected result and escalation route are clear.
- [ ] No secrets or unnecessary personal information are requested.
- [ ] Review date and content owner are recorded.

## 8. Pilot measurement and stop conditions

Collect only aggregate or anonymous feedback where feasible. Review:
- Whether users found the correct guide.
- Whether the steps were understandable.
- Whether the issue was resolved, partly resolved, or not resolved.
- Which step most often failed.
- Broken or outdated official links.
- Reports of unsafe, misleading, or privacy-invasive instructions.

Pause the affected guide immediately if it contains a dangerous instruction, requests a secret, points to an unsafe download, or materially misrepresents what GAMGAM can do. Correct and re-review it before republishing.

Do not claim success based only on page views or a passing build. Record user feedback and unresolved cases.

## 9. Current status and next action

**Completed in this document:** Pilot audience, six topic boundaries, guide structure, safety rules, feedback constraints, and testable review criteria.

**Existing implementation evidence:** The repository contains a static Arabic Help interface with six topic entry points. Five topics have embedded draft guide content; the account-recovery topic is a placeholder. The Wi-Fi guide has a single runtime source in `apps/digital-help/wifi-guide.js`; its companion Markdown file is a review record, not a duplicate guide. These assets establish that an initial code scaffold exists, not that the guides or pilot have passed acceptance.

**Not yet completed:** Content approval for all draft guides, real-device testing, router testing for the Wi-Fi guide, accessibility review, user testing, feedback handling, operational ownership, and verified deployment. The four official links in the canonical Wi-Fi guide and the official support links used by the other four draft guides were reopened and checked for topic relevance on 16 December 2026. This source-link review does not replace device testing or content approval.

**Next action:** Complete the documented hands-on checks for the canonical Wi-Fi guide on a representative Android phone and router before approving publication. Then continue source and content review for the remaining four draft guides. Keep all guides service-neutral where possible, and use named third-party products only as clearly labeled examples when a guide requires them.
