# GAMGAM Implementation Roadmap

**Status:** Initial GAMGAM Help web scaffold and five draft guides exist; the first pilot has not passed its acceptance, device-testing, or release gates.
**Direction:** Egypt first, global-ready. From Egypt to the world.

This document turns the product vision into an ordered, evidence-led delivery plan. It does not authorize paid services, select a technology stack, or claim that any feature is live.

## 1. Delivery rules

- Build one useful, testable service at a time.
- Keep GAMGAM independent from NAKLA and its infrastructure, accounts, and credentials.
- Prefer a low-cost pilot and official, licensed sources. Do not create recurring costs without an explicit budget decision.
- Design mobile-first, Arabic-first, and right-to-left from the beginning.
- Do not collect accounts, identity documents, precise location, or other personal data unless the first release demonstrably needs them.
- Label provider-supplied information, sponsored results, limitations, and unverified listings honestly.
- A successful commit or workflow is not proof of a working production service.

## 2. Relationship to the six applications


GAMGAM Main is the shared entry portal, not a seventh application. Its intended home experience is Search-led, with local and international news discovery owned by GAMGAM Search; Help, Share, Video, AI, and Account retain their independent product boundaries. The portal/news direction is documented in [ADR 0002](decisions/0002-gamgam-main-search-news-portal.md). Defining this target does not claim live search/news integrations exist or authorize a paid provider.

The GAMGAM ecosystem has six independent top-level applications: **Search, Help, Share, Video, AI, and Account**. This roadmap sequences the first limited **GAMGAM Help** pilot. The other five are separate products and are not implicitly approved for simultaneous implementation.

The older roadmap ideas — Browser, Maps, apps directory, projects, jobs, and profiles — are candidate capabilities or user journeys, not additional top-level applications. Their placement must follow the product boundaries in [the six-app architecture](GAMGAM-SIX-APPLICATIONS-ARCHITECTURE.md) and [ADR 0001](decisions/0001-six-independent-applications.md). Security, identity, notifications, localization, and media handling are shared capabilities with explicit ownership, not extra apps. GAMGAM Account is the user-facing identity application; each consuming application must still enforce its own authorization rules.

## 3. Recommended first release

### GAMGAM Digital Help — Arabic pilot

**Goal:** Help everyday users understand and safely troubleshoot common smartphone, app, Wi-Fi, and internet-use problems through clear Arabic instructions.

**Initial pilot scope**
1. A mobile-friendly Arabic help page with simple categories.
2. A small, reviewed set of step-by-step guides for common issues:
   - Wi-Fi connection and phone-side troubleshooting.
   - Mobile data and basic connection checks.
   - Finding and updating apps through official stores.
   - Common browser, search, and YouTube usage issues.
   - App permissions, storage, and update errors.
   - Safe sign-in troubleshooting and official account-recovery routes.
3. A clear distinction between checks a user can perform on their device and faults that require the internet provider or app publisher.
4. A feedback/report route that does not request passwords, one-time codes, or unnecessary personal information.
5. Arabic-first interface, accessible text, and layouts that work on low-end phones and slow connections.

**Explicitly out of scope for this pilot**
- Claiming to repair an ISP network, bypass restrictions, or recover accounts on a user's behalf.
- Asking for passwords, verification codes, recovery codes, or payment details.
- GAMGAM Video or GAMGAM Share; both are later independent products and require their own readiness approval.
- A full browser, independent web search index, advanced maps, public profiles, job marketplace, or payment system.
- Mandatory registration or paid subscriptions.

## 4. Phases and exit checks

### Phase A — Reconcile and validate the existing Help scaffold

Deliverables:
- Maintain an evidence-based inventory of repository files and their product/shared ownership.
- Reconcile the embedded Wi-Fi guide with its separate documentation copy and designate one maintained source of truth.
- Verify the official links and safety wording in each existing draft guide.
- Confirm content ownership, review dates, and device/version limitations.

Exit checks:
- The repository inventory matches the actual tracked files.
- Each draft guide has one maintained source of truth.
- No guide is described as approved before its source and device checks pass.

### Phase B — Complete the pilot definition and experience

Deliverables:
- Confirm the first audience and the most frequent problems to support.
- Finalize acceptance checks for all six topics and the feedback route.
- Complete the Arabic mobile-first navigation, accessibility, and error/help states.
- Define content review, privacy notice, feedback destination, retention, and operational ownership.

Exit checks:
- Every guide has a clear purpose, prerequisites, numbered steps, expected result, and safe escalation path.
- Instructions are checked against current official support sources.
- Feedback remains disabled until its privacy and operational requirements are approved.
- No guide requests secrets or promises an outcome it cannot guarantee.

### Phase C — Verify and improve one vertical slice

Deliverables:
- Test the existing Help interface and approved guide on representative Android devices and browsers.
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

Only after the help pilot is useful and supportable:
1. Add an official apps and digital services directory.
2. Evaluate a transparent third-party search experience and its licensing, cost, and terms.
3. Evaluate maps and routing data, including attribution, coverage, and location privacy.
4. Evaluate projects and work listings only after publisher checks, moderation, application privacy, and scam-reporting processes are defined.
5. Consider a fuller browser experience only after a separate technical, security, and maintenance review.

## 5. Other product pillars — sequencing

| Capability | Planned approach | Gate before implementation |
|---|---|---|
| Apps directory | Official store and publisher links, safety notes | Link review and publisher identification |
| Search | Start with a clearly attributed provider if feasible | Licensing, terms, cost, sponsored-result labeling |
| Maps | Licensed map and routing source | Attribution, coverage, privacy, operating cost |
| Projects and jobs | Small manually reviewed listings | Publisher verification, moderation, fraud response |
| Profiles and applications | Private by default, minimum data | Data lifecycle, access controls, deletion process |
| Full browser | Separate product and security workstream | Threat model, maintenance capacity, safe browsing design |
| GAMGAM Video | Future independent GAMGAM video product; not part of the first pilot | Copyright and licensing, content policy, reporting and moderation, child safety, privacy, account security, storage/bandwidth/delivery cost, operational capacity, and Egyptian legal review before launch; additional legal review before entering other countries |
| GAMGAM Share | Future independent GAMGAM social-sharing product; not part of the first pilot | Privacy and audience controls, content policy, reporting and moderation, child safety, anti-harassment and anti-fraud controls, account security, operational capacity, and Egyptian legal review before launch; additional legal review before entering other countries |

GAMGAM Video and GAMGAM Share require separate product discovery, risk assessment, acceptance criteria, and readiness approval after the Digital Help pilot has been evaluated. This roadmap does not select a video host, CDN, storage provider, social-network infrastructure, or paid service for either product. Compare licensing, privacy, security, moderation capability, portability, total operating cost, and exit options, and obtain explicit approval before any paid commitment.

## 6. Technology and cost decisions

No framework, hosting provider, database, authentication service, analytics vendor, map provider, or search provider is selected by this plan.

Before selecting any provider:
- Compare a no-cost or low-cost pilot option with its limits.
- Identify recurring charges, usage limits, licensing, data location, and exit options.
- Confirm whether the service can work acceptably on mobile data and slower devices.
- Obtain explicit approval before enabling a paid plan or creating a recurring commitment.

## 7. Release quality checklist

A pilot is not ready for public release until:
- Scope and acceptance checks are documented.
- Main user journeys are tested on mobile.
- Official links and safety instructions are reviewed.
- Privacy and security implications are reviewed.
- Error reporting and a responsible maintainer are defined.
- Backup and recovery needs are addressed if user data is stored.
- Deployment is verified and known limitations are visible.
- A support and update process exists.

## 8. Current status and next action

**Current status:** The repository contains an initial static GAMGAM Help interface and five embedded draft guides. The sixth guide is a placeholder. The other five top-level applications have no implementation folders or application source files in the current repository tree. No GAMGAM pilot is approved as production-ready.

**Completed:** Six-app product boundaries are recorded; the initial Help interface and draft guide content exist; pilot acceptance criteria and the repository inventory are documented.

**Next action:** Reconcile the duplicated Wi-Fi content, establish the maintained guide source, then verify and test the first guide on representative devices. Do not begin the other five applications until their separate product and readiness gates are defined.
