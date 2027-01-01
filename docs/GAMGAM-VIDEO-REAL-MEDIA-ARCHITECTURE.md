# GAMGAM Video — Real Media Architecture and Cost Review

**Status:** Architecture proposal for owner review; no provider selected and no infrastructure authorized.
**Owner:** GAMGAM / JAMALCO
**Date:** 2027-01-01
**Depends on:** Product Charter, MVP Technical Plan, GAMGAM-owned Product Decision.

## 1. Executive decision

GAMGAM Video is a GAMGAM-owned product. It must provide its own catalog, interface, policy, identity integration, publishing controls, and playback experience. A specialist infrastructure vendor may process and deliver media as a replaceable technical supplier; this does not make the product a wrapper around that vendor's consumer application.

**Recommended direction for evaluation:** build a provider-neutral GAMGAM application and backend, then use a managed video infrastructure adapter for the first real-media pilot. Do not build a self-managed transcoding/CDN stack as the first release. Keep the media-provider interface replaceable and keep all catalog, rights, moderation, and account data under GAMGAM's control.

This is a recommendation for the architecture, not a vendor selection or spending approval. No provider account, bucket, database, worker, secret, DNS record, payment method, or billing setting is authorized by this document.

## 2. Product ownership boundary

GAMGAM owns and operates:

- Product name, UI, application code, domain model, catalog, categories, discovery, watch pages, and editorial decisions.
- Public metadata, creator attribution, rights evidence references, moderation cases, audit trail, and publishing lifecycle.
- Account integration and authorization policy. GAMGAM Account remains the only identity authority; no Nakla identity or data.
- The public playback page, player controls, captions/subtitle presentation, and the API contract used by the app.
- Exportable metadata and the migration/deletion process for media assets.

A media vendor may provide storage, transcoding, adaptive-bitrate packaging, CDN delivery, and a technical playback API. GAMGAM must not rely on the vendor's consumer-facing app, catalog, social graph, or public pages as the product itself.

## 3. Proposed system architecture

```text
Viewer
  |
  v
GAMGAM Video Web App (Arabic-first, RTL)
  |                         |
  v                         v
GAMGAM Video API         GAMGAM Account
  |                      (identity authority)
  |
  +--> Video Catalog D1 (proposed separate database)
  |      - public metadata and lifecycle state
  |      - rights/provenance references
  |      - moderation and audit references
  |
  +--> Media Provider Adapter
           |
           +--> Managed video provider (provider not selected)
                    - private ingest
                    - transcoding / HLS or DASH
                    - playback delivery / CDN
                    - provider webhooks
```

The diagram is logical only. It does not describe deployed resources.

### API and adapter boundary

The application talks only to GAMGAM endpoints, not directly to provider APIs from the browser. The backend owns provider credentials and maps provider-specific IDs into opaque GAMGAM asset IDs.

Proposed provider-neutral operations:

- `createIngestSession(videoId, limits)` — server-authorized, short-lived ingest capability; only after an authenticated curator workflow exists.
- `getProcessingStatus(assetId)` — normalized states: awaiting_upload, uploaded, processing, ready, failed, deleted.
- `createPlaybackSession(assetId, viewerContext)` — returns a short-lived playback authorization or manifest reference, not a permanent public origin URL.
- `deleteAsset(assetId)` — deletion request plus verified completion.
- `handleProviderWebhook(event)` — verify authenticity, deduplicate event IDs, and update normalized state.
- `exportAssetMetadata(assetId)` — export GAMGAM metadata and provider-independent provenance needed for migration.

No provider API key or permanent media URL may be exposed to the client or written to logs.

## 4. Initial real-product scope

The first real release should be **curated viewing**, consistent with the owner decision:

1. GAMGAM curators add only content GAMGAM owns or has documented permission to publish.
2. The API records title, description, language, category, creator/public attribution, rights basis, evidence reference, visibility, and lifecycle state.
3. The media is ingested into the selected managed media provider through a restricted server-side workflow.
4. Provider processing completes and a verified webhook or server-side check marks the asset ready.
5. Only approved and ready videos appear in public discovery.
6. The GAMGAM watch page requests a short-lived playback session from GAMGAM API and plays the real media.
7. A curator can unpublish or remove the video; provider deletion and metadata retention follow the documented policy.

Do not launch public creator uploads, live streaming, comments, monetization, ads, subscriptions, payouts, recommendation ranking, DRM, or AI moderation in this phase. Internal test fixtures may be used in automated tests but must never appear as real catalog items.

## 5. Provider comparison — current public pricing snapshot

Prices below are USD public list prices checked on 2027-01-01. They are not quotes, do not include taxes or currency conversion, and may change. Confirm provider terms, account eligibility, payment requirements, data location, privacy, and overage controls before any approval.

| Option | What it provides | Published pricing snapshot | Main trade-off |
|---|---|---|---|
| Cloudflare Stream | Managed video ingest, encoding, adaptive playback, delivery | Storage: $5/month per 1,000 stored video minutes of capacity. Delivery: $1 per 1,000 minutes delivered. Ingress and encoding included; no separate egress fee. | Simplest end-to-end media service; delivery is usage-based and billed post-paid. |
| Bunny Stream | Managed encoding, storage, player, CDN delivery | Standard encoding included. Storage from $0.01/GB in Frankfurt. Standard delivery to Middle East & Africa: $0.06/GB. Published minimum monthly usage: $1. | Potentially economical; delivery cost depends on actual bytes and region; storage grows with each enabled rendition and extras. |
| Cloudflare R2 + GAMGAM media pipeline | Object storage only; GAMGAM must provide processing, packaging, playback, and delivery design | From 2027-01-01 for new pay-as-you-go subscriptions: $0.0185/GB-month; 10 GB-month free, 1m Class A and 10m Class B operations free monthly; egress free. | Not a complete video platform. Requires separate encoding/packaging/compute and operational work. Existing R2 activation in this account was previously stopped because the activation flow required payment-card and auto-charge consent; do not retry without separate approval. |

### Illustrative cost comparisons

These are arithmetic examples, not usage forecasts:

- **Cloudflare Stream:** 1,000 minutes of stored capacity = $5/month; 10,000 minutes delivered = $10; indicative total = **$15/month** before taxes or other account-specific charges.
- **Bunny Stream:** 100 GB stored in Frankfurt = about $1/month; 100 GB delivered to Middle East & Africa on Standard network = about $6; with the published $1 monthly minimum (a floor, not an additional fee), indicative total = **about $7/month**. Actual billing depends on measured encoded storage and delivered bytes. This excludes any optional paid features. Encoded renditions, MP4 fallback, originals, thumbnails, and captions increase storage.
- **R2:** 100 GB-month Standard storage less the 10 GB-month free allowance = 90 × $0.0185 = **$1.665/month** in storage, before operations. Egress is free, but this figure excludes the separate media processing, adaptive packaging, application playback controls, compute, monitoring, and any required delivery architecture. It is therefore not comparable to an end-to-end managed video price.

### Cost behavior and safeguards

- Never equate storage cost with total video cost. Include encoding, rendition multiplication, thumbnails, captions, CDN delivery, requests, logs, backups, abuse/viral traffic, and support.
- Model low, expected, and stress traffic before selecting a provider.
- Enforce application-level upload duration, file size, resolution, concurrency, and monthly delivery budgets.
- Stop accepting new uploads before limits are exceeded; do not silently upgrade, enable billing, or accept overage exposure.
- Alert on usage and cost thresholds, but do not rely on alerts as the only control.
- Require an explicit owner approval for a monthly spending ceiling and separate explicit approval for any paid account activation.

## 6. Recommendation and decision gates

### Recommended technical approach

1. Build GAMGAM-owned app/API/catalog contracts with no provider-specific assumptions in public product data.
2. Keep metadata in a dedicated Video database, separate from Account, Search, Main, Play, and Nakla. The database itself is not yet provisioned.
3. Implement a server-only media adapter and a provider-neutral playback-session endpoint.
4. Select a managed video provider for the first real playback pilot only after reviewing its terms, payment requirements, privacy/data handling, data export, deletion, and cost under Egyptian/MENA traffic.
5. Keep a documented migration path so another provider can replace the first one without rewriting the product or losing catalog/rights records.

### Provider evaluation status

- Cloudflare Stream: technically strongest fit for a simple managed first pilot; paid usage, so **not approved**.
- Bunny Stream: credible alternative; validate regional delivery, payment/account requirements, privacy terms, and migration/export before any choice; **not approved**.
- R2 plus self-managed pipeline: retain as a future architecture option, not the first MVP path; current account activation/payment gate remains in force; **not approved**.

No vendor is selected in this proposal. A provider decision requires a separate owner review of a quantified traffic scenario and total-cost ceiling.

## 7. Security, rights, and privacy requirements

- No public upload route until Account authorization, curator roles, rights evidence, report/takedown, appeal, and audit workflows are implemented and tested.
- Curator ingest is server-authorized and limited; never expose provider master keys.
- Verify provider webhooks, enforce idempotency, and reject state changes from untrusted events.
- Use short-lived playback authorization for non-public or restricted content; public catalog metadata must not expose private media origins.
- Keep rights evidence and internal review notes private.
- Record content source, rights basis, reviewer, terms version, decision, and relevant timestamps.
- Provide copyright/privacy complaint intake, emergency unpublish, takedown, appeal, restoration, and deletion workflows before public publishing.
- Do not log media tokens, signed URLs, credentials, private evidence, or private account details.
- Publish a clear privacy notice describing the selected media processor and data shared with it before the pilot.

## 8. Acceptance gates for real playback

The first release is not operational until all of these are demonstrated:

- A curator can ingest a rights-cleared real video through the approved restricted workflow.
- Processing status transitions are verified and failure/retry paths work.
- Only approved, ready assets appear in public discovery.
- A viewer can play the real video on Android mobile and desktop using adaptive playback, with working seek, pause, captions metadata, and low-bandwidth behavior.
- Playback authorization, expiry, unpublish, and deletion are tested.
- No provider secrets or permanent private URLs are exposed to the browser or logs.
- Cost and quota limits are tested at their thresholds and fail closed.
- Rights/takedown and privacy workflows are tested.
- Production behavior is verified after a separately approved deployment.

## 9. Explicit non-authorization

This document does **not** authorize:
- Cloudflare Stream, R2, Bunny Stream, AWS, or any other vendor account or paid plan.
- Entering payment details, enabling auto-charge, billing, or paid quotas.
- Creating buckets, databases, queues, Workers, secrets, domains, DNS records, or production resources.
- Public uploads, live streaming, or public creator onboarding.
- Production deployment or claims that real playback is already available.

All such actions require separate explicit owner approval after the relevant cost and risk review.

## 10. Next step

Review this architecture and choose whether to proceed to a provider-specific cost/terms review. Only after that review and separate explicit approval may provisioning begin. Until then, engineering work may proceed on provider-neutral application contracts and tests, but must not misrepresent test media as real product content.
