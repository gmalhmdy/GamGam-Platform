# GAMGAM Video — MVP Technical Plan (Pre-Implementation)

**Status:** Engineering proposal for review; not an implementation, product-owner decision, or launch approval.  
**Owner:** GAMGAM / JAMALCO  
**Related charter:** [GAMGAM Video Product Charter](../products/GAMGAM-VIDEO-PRODUCT-CHARTER.md)

## 1. Current repository finding

The repository contains the Video product charter only. There is no `apps/gamgam-video` application, Video API, media database, upload pipeline, playback service, or Video-specific test suite on `main`. Therefore Video must not be described as built or operational.

The charter is explicitly a planning draft. This document turns its permitted next work into a staged engineering plan while leaving owner decisions and infrastructure approval gates intact.

## 2. Recommended delivery sequence

### Stage V0 — Product and trust decisions (no runtime resources)

Resolve the owner decisions listed in the charter before choosing a public audience, content policy, upload limits, or creator model. In particular:

- Decide whether the first audience is viewers, invited pilot creators, or selected creators.
- Decide whether the first release is a curated viewing experience or includes creator submissions.
- Define permitted/restricted categories, age handling, rights evidence, complaint handling, takedown, appeal, and restoration.
- Name the human review owner and realistic response process.
- Define what content GAMGAM can lawfully publish and who is accountable for each item.

A declaration checkbox is not sufficient evidence of ownership or consent. Disputed or high-risk content must remain unpublished.

### Stage V1 — Local, mock-backed application foundation

After the V0 product decisions are approved, build a standalone Arabic-first responsive application under `apps/gamgam-video/` with:

- Discovery/list and video-detail/watch routes.
- Explicit content states: draft, pending review, approved, rejected, unpublished, removed.
- Publisher/creator attribution and source/rights provenance fields.
- Accessible keyboard controls, RTL layout, captions/subtitles metadata, and low-bandwidth behavior.
- A repository-local fixture adapter only; no public uploads, external media requests, real user submissions, or claims of live playback.
- Unit and browser tests for routing, empty/loading/error states, content-state visibility, RTL, accessibility basics, and unavailable media.

Fixtures must be visibly labeled as test data and must not masquerade as real creators, videos, views, or publication dates.

### Stage V2 — Security and operational design

Before any real media is accepted, design and test:

- Server-side authorization and cross-account isolation.
- Rights declaration and provenance evidence with versioned terms acceptance.
- Report, copyright/privacy complaint, takedown, appeal, restoration, and emergency unpublish workflows.
- Audit records that avoid storing private media or signed URLs in logs.
- Upload validation, safe media probing, malware-validation boundary, processing isolation, retry/cleanup, and deletion.
- Abuse controls for impersonation, harassment, illegal content, child safety, and non-consensual intimate imagery.

No public submission route should exist until the complete workflow is implemented and tested.

### Stage V3 — Infrastructure decision (separate approval required)

Compare storage and delivery options using current provider terms and a documented cost model. Evaluate total cost, not storage price alone:

- Stored GB-month and retention.
- Upload/download operations and playback egress/bandwidth.
- Transcoding, thumbnails, captions, queueing, metadata, monitoring, and backups.
- Abuse/viral traffic and worst-case exposure.
- Data export, deletion, portability, and exit/migration costs.
- Free-tier ceilings, quota behavior, and whether overages can trigger automatic charges.

No provider is selected by this plan. Cloudflare R2 is not approved. Do not create buckets, domains, queues, databases, secrets, billing settings, or production Workers for Video without a separate explicit owner approval. Any free-tier overage must fail closed; it must never silently upgrade or enable billing.

### Stage V4 — Controlled pilot and release gates

A pilot can be considered only after the owner has approved its audience, content policy, operational reviewer, infrastructure, limits, and privacy notice. Release evidence must include end-to-end tests, supported-device playback checks, authorization/isolation tests, rights and takedown drills, quota/overage tests, and verified production behavior.

## 3. Architecture boundaries

Keep Video an independent GAMGAM application. Do not merge its domain rules or media records into GAMGAM Main, Search, Play, or Account.

- **GAMGAM Account** is the only identity authority. Video may consume documented identity/authorization contracts after Account is ready; it must not create a duplicate identity store or use Nakla identity/data.
- **GAMGAM Search** may later index approved public Video metadata only, with source attribution and an explicit integration contract. Search must not expose private media or private creator/account data.
- **GAMGAM Main** is a portal and navigation surface, not Video's backend.
- **GAMGAM Play** is a catalog and distribution surface, not a video host.
- **Media bytes** must remain separate from public metadata and private account data. Never treat an obscure URL as authorization.
- **No third-party embed or hosting provider** is selected in this plan; external embeds can disclose viewer data and impose availability, rights, and policy dependencies.

## 4. Delivery option comparison

| Option | Benefit | Main risks / limitations | Current decision |
|---|---|---|---|
| Curated local/mock foundation | No provider dependency or media cost; allows UI and domain tests | Not real playback; fixture data only | Safe first engineering step after product decisions |
| External-platform links/embeds | Avoids GAMGAM storing media | Not a fully owned viewing experience; privacy, availability, rights, and platform-policy dependencies | Not selected |
| GAMGAM-managed object storage and processing | Greater control over media lifecycle and playback | Storage, egress, processing, abuse, deletion, and operational costs; needs full security design | Not approved; R2 explicitly not authorized |
| Self-managed media infrastructure | Potential control and portability | Significant operational, security, reliability, and bandwidth burden | Not recommended for initial MVP without evidence |

No current free-tier claim is made here. Provider limits and pricing must be checked at the time of a separate infrastructure decision.

## 5. Initial domain model proposal

The model below is conceptual only; it does not create a schema or database.

- `VideoRecord`: opaque ID, title, description, language, category, lifecycle state, creator reference, timestamps backed by evidence, and public/private visibility.
- `CreatorReference`: Account subject reference, public display identity, and verification state only when supported by a real process.
- `RightsDeclaration`: submitter, rights basis, covered assets/participants, terms version, accepted-at timestamp, and review state.
- `ProvenanceRecord`: source, authorization evidence reference, reviewer decision, and audit timestamps.
- `ModerationCase`: report category, case state, assigned reviewer, actions, appeal, and resolution evidence.
- `MediaAsset`: opaque asset ID, storage state, technical metadata, integrity result, and deletion state. No storage provider or URL contract is assumed.

Do not expose internal account identifiers, evidence, reviewer notes, or private asset locations through public metadata APIs.

## 6. Required test matrix before public upload

| Area | Minimum cases |
|---|---|
| Rights | Missing declaration, invalid declaration, disputed rights, approved evidence, terms-version change |
| Authorization | Anonymous, owner, other account, reviewer, revoked access; cross-account reads and writes |
| Lifecycle | Draft, pending, approved, rejected, unpublished, removed; only approved public content discoverable |
| Complaints | Copyright, privacy/consent, safety; takedown, appeal, restore, repeat reports |
| Media | Invalid type, corrupt file, oversized file, interrupted transfer, integrity mismatch, processing failure, retry, cleanup |
| Privacy | No private media in public responses; no signed URLs/secrets in logs; deletion and retention |
| Playback | Range requests, mobile/desktop, low bandwidth, unavailable asset, captions/subtitles, keyboard access |
| Cost safety | Quota reached, egress limit reached, processing cap reached; fail closed with no billing activation |

## 7. Non-goals and explicit prohibitions

This plan does not authorize or implement public uploads, live streaming, monetization, ads, subscriptions, creator payouts, recommendations, DRM, automatic copyright detection, AI moderation, external provider accounts, R2, DNS changes, production deployment, new secrets, or billing changes.

It does not declare GAMGAM Video production-ready, moderated, safe, or capable of storing/streaming videos.

## 8. Immediate next engineering actions

1. Obtain owner decisions for the V0 questions in the product charter.
2. Convert approved decisions into a versioned product scope and acceptance checklist.
3. Implement V1 as an isolated local/mock-backed application with tests and no external media resources.
4. Review the implementation and threat model before proposing any infrastructure.
