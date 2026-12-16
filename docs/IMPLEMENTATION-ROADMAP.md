# GAMGAM Implementation Roadmap

**Status:** GAMGAM Search v1 (Main portal and publisher-attributed news feed) is deployed as an initial release. GAMGAM Help is the next application workstream; its existing interface and five draft guides still require review and acceptance before any production claim.
**Direction:** Egypt first, global-ready. From Egypt to the world.

This document turns the product vision into an ordered, evidence-led delivery plan. It does not authorize paid services, select a technology stack, or claim that any feature is fully production-ready.

## 1. Delivery rules

- Build one useful, testable service at a time.
- Keep GAMGAM independent from NAKLA and its infrastructure, accounts, and credentials.
- Prefer a low-cost pilot and official, licensed sources. Do not create recurring costs without an explicit budget decision.
- Design mobile-first, Arabic-first, and right-to-left from the beginning.
- Do not collect accounts, identity documents, precise location, or other personal data unless the first release demonstrably needs them.
- Label provider-supplied information, sponsored results, limitations, and unverified listings honestly.
- A successful commit or workflow is not proof of a working production service.
- Keep completed releases distinct from remaining improvements; do not silently expand scope or mark an unverified feature complete.

## 2. Relationship to the six applications

GAMGAM Main is the shared entry portal, not a seventh application. Its home experience is Search-led, with local and international news discovery owned by GAMGAM Search; Help, Share, Video, AI, and Account retain their independent product boundaries. The portal/news direction is documented in [ADR 0002](decisions/0002-gamgam-main-search-news-portal.md).

The GAMGAM ecosystem has six independent top-level applications: **Search, Help, Share, Video, AI, and Account**. GAMGAM Search has reached its initial deployed release. GAMGAM Help is the next application workstream. The other four remain separate products and are not implicitly approved for simultaneous implementation.

The older roadmap ideas — Browser, Maps, apps directory, projects, jobs, and profiles — are candidate capabilities or user journeys, not additional top-level applications. Their placement must follow the product boundaries in [the six-app architecture](GAMGAM-SIX-APPLICATIONS-ARCHITECTURE.md) and [ADR 0001](decisions/0001-six-independent-applications.md). Security, identity, notifications, localization, and media handling are shared capabilities with explicit ownership, not extra apps. GAMGAM Account is the user-facing identity application; each consuming application must still enforce its own authorization rules.

## 3. GAMGAM Search — initial release delivered

**Delivered:** GAMGAM Main is deployed with the news feed shown on opening, six editorial sections, publisher-attributed RSS/Atom news items, publisher-provided summaries and images when supplied, and links to original publisher pages. The Main portal links to the separate Help route.

**Release boundary:** This is an initial deployed release, not a completed independent web search engine or a fully mature news service. A live web-search provider is not connected. Some news categories (including gold, dollar, and relationships) still lack verified live sources. Feed classification, missing publication timestamps, summary relevance, and image-to-story matching remain quality improvements to address in a later Search iteration.

**Rule:** Do not invent news, prices, publication times, summaries, or images. Preserve publisher attribution and send readers to the original article. Do not treat an RSS image as story-specific unless its relationship to that item is supported.

## 4. GAMGAM Help — next application workstream

### Goal

Help everyday users understand and safely troubleshoot common smartphone, app, Wi-Fi, and internet-use problems through clear Arabic instructions.

### Existing scope

The repository currently contains:
1. A mobile-friendly Arabic help page with six topic entry points.
2. Five topics with draft content:
   - Wi-Fi connection and phone-side troubleshooting.
   - Mobile data and basic connection checks.
   - Finding official apps and safe downloads.
   - Updating apps through official stores.
   - Common browser, search, and video troubleshooting.
3. One safe sign-in and account-recovery topic that remains a placeholder.
4. A separate Wi-Fi guide source file used by the application.

The presence of a page or draft content does not mean the instructions have been approved or device-tested.

### Explicitly out of scope for this pilot

- Claiming to repair an ISP network, bypass restrictions, or recover accounts on a user's behalf.
- Asking for passwords, verification codes, recovery codes, or payment details.
- GAMGAM Video or GAMGAM Share; both are later independent products and require their own readiness approval.
- A full browser, advanced maps, public profiles, job marketplace, or payment system.
- Mandatory registration or paid subscriptions.

## 5. Help delivery phases and exit checks

### Phase A — Reconcile and validate the existing Help scaffold

Deliverables:
- Maintain an evidence-based inventory of repository files and their product/shared ownership.
- Reconcile the embedded Wi-Fi guide with its separate documentation copy and designate one maintained source of truth.
- Verify the official links and safety wording in each existing draft guide.
- Confirm content ownership, review dates, and device/version limitations.

Exit checks:
- The repository inventory matches the actual tracked files.
- Each guide has one maintained source of truth.
- No guide is described as approved before its source and device checks pass.

### Phase B — Complete the pilot definition and experience

Deliverables:
- Confirm the first audience and the most frequent problems to support.
- Finalize acceptance checks for all six topics and decide whether the sixth guide is ready to be written.
- Complete Arabic mobile-first navigation, accessibility, and error/help states.
- Define content review, privacy notice, feedback destination, retention, and operational ownership.

Exit checks:
- Every published guide has a clear purpose, prerequisites, numbered steps, expected result, and safe escalation path.
- Instructions are checked against current official support sources.
- Feedback remains disabled until its privacy and operational requirements are approved.
- No guide requests secrets or promises an outcome it cannot guarantee.

### Phase C — Verify and improve one vertical slice

Deliverables:
- Test the existing Help interface and one reviewed guide on representative Android devices and browsers.
- Fix usability, accessibility, content, and navigation defects found during testing.
- Add automated checks for links, content structure, and basic accessibility where practical.
- Keep the implementation lightweight and compatible with slow connections.

Exit checks:
- The build passes its automated checks.
- The guides and official links are manually reviewed.
- The agreed device and accessibility checks are recorded.
- No secrets or unnecessary personal data are present in the repository or logs.

### Phase D — Limited pilot

Deliverables:
- Test with a small group in Egypt.
- Record anonymous or aggregated feedback where possible.
- Track guide usefulness, failed steps, broken links, and unresolved issues.

Exit checks:
- Critical safety or privacy issues are fixed.
- Common failure points are documented.
- A decision is recorded to improve, expand, or stop the pilot.

### Phase E — Expand carefully

Only after the Help pilot is useful and supportable:
1. Add an official apps and digital services directory.
2. Evaluate maps and routing data, including attribution, coverage, and location privacy.
3. Evaluate projects and work listings only after publisher checks, moderation, application privacy, and scam-reporting processes are defined.
4. Consider a fuller browser experience only after a separate technical, security, and maintenance review.

## 6. Other product pillars — sequencing

| Capability | Planned approach | Gate before implementation |
|---|---|---|
| Search web results | Evaluate a clearly attributed provider or licensed index | Licensing, terms, cost, privacy, sponsored-result labeling |
| Gold and currency information | Connect verified, timestamped sources | Source reliability, update cadence, currency/unit clarity |
| Maps | Licensed map and routing source | Attribution, coverage, privacy, operating cost |
| Projects and jobs | Small manually reviewed listings | Publisher verification, moderation, fraud response |
| Profiles and applications | Private by default, minimum data | Data lifecycle, access controls, deletion process |
| Full browser | Separate product and security workstream | Threat model, maintenance capacity, safe browsing design |
| GAMGAM Video | Future independent GAMGAM video product | Copyright and licensing, content policy, reporting and moderation, child safety, privacy, account security, storage/bandwidth/delivery cost, operational capacity, and Egyptian legal review before launch; additional legal review before entering other countries |
| GAMGAM Share | Future independent GAMGAM social-sharing product | Privacy and audience controls, content policy, reporting and moderation, child safety, anti-harassment and anti-fraud controls, account security, operational capacity, and Egyptian legal review before launch; additional legal review before entering other countries |

GAMGAM Video and GAMGAM Share require separate product discovery, risk assessment, acceptance criteria, and readiness approval. This roadmap does not select a video host, CDN, storage provider, social-network infrastructure, or paid service for either product. Compare licensing, privacy, security, moderation capability, portability, total operating cost, and exit options, and obtain explicit approval before any paid commitment.

## 7. Technology and cost decisions

No framework, hosting provider, database, authentication service, analytics vendor, map provider, or search provider is selected by this plan.

Before selecting any provider:
- Compare a no-cost or low-cost pilot option with its limits.
- Identify recurring charges, usage limits, licensing, data location, and exit options.
- Confirm whether the service can work acceptably on mobile data and slower devices.
- Obtain explicit approval before enabling a paid plan or creating a recurring commitment.

## 8. Release quality checklist

A pilot is not ready for public production release until:
- Scope and acceptance checks are documented.
- Main user journeys are tested on mobile.
- Official links and safety instructions are reviewed.
- Privacy and security implications are reviewed.
- Error reporting and a responsible maintainer are defined.
- Backup and recovery needs are addressed if user data is stored.
- Deployment is verified and known limitations are visible.
- A support and update process exists.

## 9. Current status and next action

**Search:** Initial release deployed. Remaining work is tracked as a separate quality and capability iteration; it does not block starting the next application.

**Help:** Existing static interface, five draft guides, and one placeholder. Not yet approved as production-ready. The next work is to audit the five guides and their official sources, reconcile the Wi-Fi source of truth, and define acceptance checks before changing user-facing behavior.

**Other applications:** Share, Video, AI, and Account remain independent future workstreams. Their implementation order should follow product value, risk, and readiness rather than being started in parallel.

**Next action:** Begin the GAMGAM Help audit without paid services, account collection, or changes to the Search deployment. Record evidence and limitations; do not claim device testing unless it is actually performed.
