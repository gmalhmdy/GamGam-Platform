# GAMGAM Product Discovery

**Status:** Product direction identified — first release scope and operating model still require validation.

## Vision

Build GAMGAM as an accessible digital platform that helps people access the internet, find information and places, use digital tools, and discover legitimate projects and work opportunities.

Start in Egypt, with product boundaries and interfaces suitable for future international expansion.

## The six-application product model

GAMGAM has six top-level applications: **Search, Help, Share, Video, AI, and Account**. This is the product taxonomy; the discovery areas below are not ten separate applications. They are candidate capabilities and user journeys to be assigned to one of the six products, shared platform foundations, or deferred proposals. An item must not become a seventh application without an explicit architecture decision.

| Top-level application | Primary responsibility | Candidate discovery areas |
|---|---|---|
| GAMGAM Search | Find and evaluate information and resources | Search, maps/location discovery where justified, apps/services directory, discovery of projects and opportunities |
| GAMGAM Help | Practical digital guidance and troubleshooting | Digital Help guides, digital literacy, safe app and service instructions |
| GAMGAM Share | GAMGAM-owned social publishing and community | Posts, feeds, following, comments, audience and privacy controls |
| GAMGAM Video | GAMGAM-owned video publishing and viewing | Creator channels, video discovery, playback, captions and rights workflows |
| GAMGAM AI | AI assistance and task-focused tools | Conversational assistance, drafting, summarization, analysis and task tools |
| GAMGAM Account | Identity and user account controls | GAMGAM ID, profiles, sign-in, recovery, sessions, preferences and connected-app permissions |

Cross-cutting capabilities such as security, privacy, notifications, localization, media processing, storage, and audit are shared platform responsibilities with explicit ownership and contracts. They are not additional top-level applications. Mail, Cloud, Browser, Store, and Play remain exploratory concepts until their user journeys and placement are explicitly decided.

## Discovery areas and candidate user journeys

### Candidate capability: Browser

A simple, secure browsing experience for opening websites and using online services. Priorities include speed on mobile connections, Arabic usability, privacy controls, safe browsing guidance, and accessible design.

### GAMGAM Search

**Primary home role:** GAMGAM Main opens with the Search experience as its primary interaction. The shared Main portal is an entry shell, not a seventh product; it links to the six independent applications.

**Integrated news discovery:** Search also owns local and international news discovery. The initial market is Egypt, with an Egypt-wide feed and optional governorate/city filtering, plus a separate international feed. News cards must identify the publisher, show the publication date/time, and open the original article. Use permitted/licensed feeds or publisher APIs, preserve attribution, avoid republishing full articles by default, and label sponsored content. Do not require precise location or registration for the basic experience. Provider licensing, coverage, freshness, privacy, reliability, rate limits, and cost must be reviewed before integration. No paid provider is pre-approved.

The portal and news direction is recorded in [ADR 0002](decisions/0002-gamgam-main-search-news-portal.md).

A GAMGAM-owned search experience and product identity for websites, information, services, apps, and useful resources. Search results must distinguish ads or sponsored placements from organic results, show sources clearly, and provide reporting for harmful or misleading content. GAMGAM must not be defined as a Google search shortcut or as a wrapper for one provider. A first release may use a clearly disclosed, licensed external search source while GAMGAM validates demand and its independent capabilities; document provider dependence, attribution, limits, and a replacement path. Do not claim to operate a full independent web index until one actually exists.

### Candidate capability: Maps and location

Help users find places and services, explore locations, and get directions. Show map-data and routing-provider attribution and disclose coverage or accuracy limits. Location sharing must be opt-in, with clear controls; do not expose a user's live location publicly by default.

### GAMGAM Video

An independent GAMGAM video platform where users and approved publishers can publish, discover, watch, and share video content under GAMGAM's own product identity and rules. The product direction may include creator channels, subscriptions or follows, search and discovery, and viewer interaction. Before implementation, define copyright handling, content rules, reporting and moderation, child-safety protections, privacy controls, accessibility, and a sustainable video storage and delivery model. Any infrastructure provider must remain a disclosed, replaceable supplier—not the owner of GAMGAM's product identity.

### GAMGAM Share

An independent GAMGAM social-sharing platform where people can publish updates and media, follow people or topics, discover public content, and manage how they interact and share. Define privacy defaults, audience controls, blocking, reporting, moderation, impersonation and spam handling, and user data controls before implementation. GAMGAM owns the product experience and community rules; external infrastructure, if used, must be replaceable and must not turn the product into a branded wrapper for another social network.

### GAMGAM Help — Digital Help

Help everyday users understand and solve common internet and smartphone-app problems in simple Arabic:
- Internet access and Wi-Fi troubleshooting.
- Finding, downloading, installing, and updating apps through official and trusted sources.
- Google Search, YouTube, browser, and app usage and common troubleshooting.
- App setup, permissions, settings, and common errors.
- Sign-in troubleshooting and official account-recovery guidance.
- Step-by-step digital literacy for people less comfortable with smartphones.

### Candidate capability: Apps and Digital Services Directory

Help users discover useful apps and online services with clear descriptions, supported devices, official download links, publisher identity where available, and safety notes. Do not host or distribute modified, cracked, pirated, or untrusted app packages.

### Candidate journey: Clear Projects

Give organizations, businesses, and individuals a way to publish well-defined projects and give users a way to apply or offer their skills.

Every project listing should state:
- Who is publishing it and whether the publisher's identity has been checked.
- Actual work, deliverables, and required skills.
- Location and whether it is remote, on-site, or hybrid.
- Budget or payment range, currency, and milestones where applicable.
- Expected start date, deadline, and estimated duration.
- Selection criteria, application steps, and contact/support route.
- Any costs, tools, equipment, or prerequisites the worker must provide.

### Candidate journey: Work and Opportunities

Separate opportunity types:
- Permanent or temporary employment.
- Freelance assignments and paid gigs.
- Contract or project-based work.
- Internships and apprenticeships.
- Training and skills-development opportunities.

Each listing must show its type, eligibility, location/remote status, compensation if known, duration, requirements, deadline, and source. Distinguish verified facts from publisher-supplied information.

### GAMGAM Account — User Profiles and Applications

Let users describe skills, experience, portfolio, preferred work type, and availability. Keep profiles private by default and let users control what is shared with a project publisher or employer.

Show application states only when the responsible publisher reports them. Never imply GAMGAM guarantees selection or employment.

## Trust, safety, and fairness

- Never ask users to share passwords, one-time codes, recovery codes, or payment-card details.
- Prefer official app stores and official service support/recovery pages.
- Do not promise to repair an internet provider's network or bypass provider restrictions.
- Screen publishers and provide reporting and dispute channels; describe exactly what each verification check means.
- Clearly label unverified listings and remove fraudulent, misleading, discriminatory, or prohibited listings.
- Never charge applicants an undisclosed fee to access a job or promise guaranteed employment.
- Explain payment terms before a user accepts paid work; do not claim payment protection or escrow unless a real, tested mechanism exists.
- Collect minimum personal data, restrict access, and define retention and deletion rules.
- Location sharing must be opt-in and purpose-limited.
- Respect intellectual property, website terms, map licensing, and third-party search/API requirements.

## Independent product readiness gates for Video and Share

GAMGAM Video and GAMGAM Share are future GAMGAM-owned products, not services that have been built, launched, or approved for implementation. They are not part of the first Digital Help pilot.

Before either product is approved for implementation, complete and document all of the following:
- Copyright ownership, licensing, takedown handling, and rights-holder dispute procedures.
- Clear content policies, user terms, reporting channels, moderation staffing, escalation, and appeals.
- Child-safety protections and age-appropriate access controls.
- Privacy defaults, audience controls, data minimization, retention, and deletion.
- Account security, abuse prevention, impersonation and fraud response.
- Storage, bandwidth, video processing and delivery requirements, expected scale, and a realistic operating-cost model.
- Operational ownership, incident response, and sustainable user-support capacity.
- Local legal review in Egypt before launch, plus jurisdiction-specific legal review before entering other countries.

No video host, CDN, storage vendor, social platform, or paid infrastructure provider is selected or authorized by this product vision. Any future supplier must be assessed for licensing, privacy, security, total cost, portability, and a credible exit path, with explicit approval before paid commitments.
 
## First limited pilot scope

The first pilot is **GAMGAM Digital Help only**: a limited, Arabic-first set of reviewed guides for common smartphone, app, Wi-Fi, and internet-use problems in Egypt. This matches the phased delivery plan in [the implementation roadmap](IMPLEMENTATION-ROADMAP.md) and the acceptance criteria in [the Digital Help acceptance document](DIGITAL-HELP-ACCEPTANCE.md).

Do not treat the other product pillars as part of this first pilot. Browser, Search, Maps, Video, Share, the apps directory, projects, work opportunities, and profiles remain strategic product directions for later phases. Each requires its own validated user need, acceptance criteria, licensing and provider review, cost assessment, privacy and security review, and operational support plan before implementation.

References to Google Search, YouTube, Chrome, or other external products in Digital Help are examples of third-party services users may ask for help with. They are not GAMGAM products, required infrastructure, or the definition of GAMGAM. Any future external provider use must be disclosed, legally permitted, cost-reviewed, and replaceable; it must not define GAMGAM's identity.

## Candidate assessment

Score each pilot component from 1 (weak) to 5 (strong) after user research:

| Criterion | What to verify |
|---|---|
| User need | Evidence of recurring need and demand |
| Reachability | Ability to recruit users and legitimate publishers |
| Pilot simplicity | Ability to test a narrow service safely |
| Operational feasibility | Ability to keep content, listings, and support accurate |
| Cost | Build, API/licensing, and ongoing operating cost |
| Risk | Privacy, security, scams, fraud, location, and legal risks |
| Expansion | Ability to add categories, languages, and countries |

## Decisions still required

1. Identify the first user group and priority use cases.
2. Validate the Digital Help pilot as the first release; approve any later product pillar separately after its own requirements and readiness checks.
3. Define the capabilities GAMGAM must own versus those that may temporarily use external providers; document ownership boundaries, licensing, attribution, cost, privacy, moderation, safety, and provider-replacement requirements for search, browser, maps, video, and social sharing.
4. Define publisher verification and listing moderation.
5. Define application handling and user privacy controls.
6. Set measurable pilot success and stop criteria.
7. Estimate operating costs and support capacity.
8. Select technology only after requirements are clear.

## Delivery sequence

1. Validate user needs and recruit a small, representative group of pilot users in Egypt to test the Digital Help guides.
2. Write testable acceptance criteria and trust policies.
3. Choose the smallest suitable architecture and technology stack.
4. Implement one working vertical slice.
5. Add automated tests, security checks, logging, moderation, and recovery procedures.
6. Run a limited pilot with clear limitations.
7. Verify the deployed release before calling it production-ready.

## Current decision

The six top-level applications are **GAMGAM Search, GAMGAM Help, GAMGAM Share, GAMGAM Video, GAMGAM AI, and GAMGAM Account**. The discovery areas above are capabilities or candidate user journeys mapped to those products; they do not create additional top-level applications. Browser, Mail, Cloud, Maps, Store, Play, projects, and work opportunities remain candidate capabilities or proposals whose ownership and feasibility require explicit decisions.

The first limited release remains GAMGAM Help only. The existing repository contains an initial implementation and draft guide content, but the pilot has not passed its acceptance, device-testing, and deployment gates. Search, Share, Video, AI, and Account each require their own product charter, risk review, acceptance criteria, and implementation approval. This document does not claim any of the six applications is production-ready, nor does it approve providers, paid services, costs, or launch dates.
