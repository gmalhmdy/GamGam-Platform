# GAMGAM Video — JAMALCO-Owned Infrastructure Plan

**Status:** Owner-approved direction; architecture plan only. No server or infrastructure has been provisioned.
**Owner:** JAMALCO
**Product:** GAMGAM Video
**Date:** 2027-01-01
**Supersedes:** The external managed-media proposal in PR #191 (closed without merge).

## 1. Binding ownership decision

GAMGAM Video is a JAMALCO-owned product. Its application, source code, catalog, metadata, rights records, playback interface, operating policies, and future revenue belong to and remain under JAMALCO's control.

The production media system must run on physical servers and storage owned or directly controlled by JAMALCO. Do not make a third-party video platform, managed media service, or external cloud object-storage product the foundation of the product.

Open-source software components may be installed and operated on JAMALCO-controlled machines. They are software tools, not substitute video platforms. Network connectivity still requires an internet carrier; that does not transfer ownership of the GAMGAM product or media system.

## 2. Non-negotiable cost and ownership rules

- Use free and open-source software wherever practical.
- No purchase, rental, paid plan, card entry, auto-charge, billing activation, paid quota, or paid infrastructure without separate explicit owner approval.
- No Cloudflare Stream, Bunny Stream, R2, AWS S3, or other third-party media-storage/video-hosting foundation.
- No production DNS, firewall exposure, public server deployment, or network change without a separate security and owner review.
- Do not claim real public playback until a JAMALCO-controlled server, storage, bandwidth, security, and end-to-end playback have been verified.
- Free temporary development/preview hosting may be used only for application code and non-sensitive test material where its limits are understood. It is not the permanent home for users' videos.
- If no suitable JAMALCO-controlled machine and network are currently available, pause public media hosting. Continue source-code work and local tests; do not quietly substitute a third-party service.

## 3. Target architecture

```text
Viewer
  |
  v
GAMGAM Video Web App (JAMALCO product)
  |
  v
GAMGAM Video API (JAMALCO-operated)
  |                         |
  v                         v
Video Catalog Database   GAMGAM Account
(on controlled server)   (single identity authority)
  |
  v
JAMALCO Media Library
(original video files + generated renditions)
  |
  v
Self-hosted processing and playback
(FFmpeg + HLS + web server)
  |
  v
Internet connection / telecom carrier
  |
  v
Viewers
```

This is a target design, not a description of deployed resources.

## 4. Software building blocks

Use replaceable, open-source components installed on JAMALCO-controlled machines:

- **FFmpeg:** inspect and transcode authorized source videos into playback renditions.
- **HLS:** package video into a manifest and media segments for adaptive playback.
- **Self-hosted HTTPS web server/reverse proxy:** serve the GAMGAM application, API routes, and authorized media paths.
- **GAMGAM-owned player interface:** playback page and controls remain part of GAMGAM, not a vendor's consumer application.
- **Video Catalog database:** separate metadata database for titles, descriptions, categories, language, creator attribution, rights evidence references, publication status, and audit history. Do not reuse the Account database as the video catalog.
- **Background processing queue/worker:** handle transcode jobs, retries, and status updates without blocking viewer requests.

A live-streaming server is not required for the first video-on-demand release. Live streaming is a separate future phase and requires a separate design and approval.

## 5. Storage and media lifecycle

The controlled media library must keep clear separation between:

1. Original source files.
2. Generated playback renditions and HLS segments.
3. Posters, thumbnails, and captions/subtitles.
4. Private rights evidence and internal moderation records.
5. Backups.

Use checksums and integrity verification. Disk mirroring/RAID is not a backup. A reliable backup requires a separate JAMALCO-controlled physical location or device; do not silently use a third-party cloud backup service.

The system must support media export, migration between JAMALCO-owned machines, verified deletion, and catalog continuity without dependence on a vendor-specific media ID.

## 6. First real product scope

The first release is curated video-on-demand viewing:

- Arabic-first, RTL, responsive GAMGAM interface.
- Catalog contains only real videos that JAMALCO owns or has documented permission to publish.
- Restricted curator workflow; no public uploads at launch.
- Only reviewed, rights-cleared, successfully processed videos can be published.
- Real playback on Android and desktop, including seek, pause, captions where available, and adaptive quality where the source and server capacity permit.
- Unpublish, takedown, and verified deletion workflows.
- No fabricated sample videos in the public catalog.

Comments, public creator onboarding, open uploads, live streaming, DRM, recommendation ranking, and AI moderation are outside this first release and require separate scope decisions.

## 7. Revenue-ready, but no monetization activation

Design GAMGAM Video so JAMALCO can introduce revenue later without surrendering product ownership:

- Keep a clean separation between free viewing, future premium entitlements, and future advertising placements.
- Define internal event and reporting contracts without collecting unnecessary personal data.
- Keep future subscription, advertising, sponsorship, and licensing options behind disabled feature flags.
- Any payment processor, ad network, billing account, subscription collection, payout, or revenue-sharing agreement requires separate owner approval and a legal/privacy review.
- No ads, paid subscriptions, charges, payouts, or monetization integrations are activated in this phase.

The architecture being revenue-ready does not mean revenue is already being earned. Public streaming may incur real bandwidth and electricity/network costs even when the software is free.

## 8. Security, privacy, and rights gates

Before exposing a server to the public internet:

- Verify ownership/control of the host, operating system, storage, and network access.
- Apply OS updates, least-privilege service accounts, firewall policy, HTTPS, secret handling, and secure backups.
- Keep Account as the only identity authority; do not duplicate identities or use Nakla data.
- Keep private rights evidence, moderation notes, credentials, and playback authorization out of public responses and logs.
- Validate file type, size, duration, and processing limits; isolate media processing and enforce resource limits.
- Add rate limits, abuse reporting, takedown, appeal, audit, and emergency unpublish controls.
- Document data retention, deletion, backup restoration, and incident response.
- Measure storage, CPU/RAM, disk I/O, upload bandwidth, outbound bandwidth, and concurrent playback capacity.

## 9. Staged implementation gates

### Stage A — source code and local tests (no spending)
Build the GAMGAM-owned catalog/API/player contracts, local development workflow, test fixtures, media validation, and FFmpeg/HLS integration tests. Use only developer-controlled local files and synthetic test fixtures.

### Stage B — JAMALCO equipment inventory (no configuration changes)
Record whether JAMALCO already has a suitable computer/server/NAS, usable disks, power protection, network upload capacity, and a safe location. Inventory only; do not buy, rent, expose ports, change DNS, or activate billing.

### Stage C — private end-to-end test (requires suitable existing equipment)
On an existing controlled machine, test one rights-cleared sample video from source file through transcoding to playback on a private LAN. Record real CPU, disk, and throughput results. Do not expose the machine publicly.

### Stage D — public pilot readiness review
Review security, bandwidth, backup, legal rights, operational capacity, and expected traffic. If the existing setup is insufficient, stop and present options with costs for explicit approval. No automatic purchase or rental.

### Stage E — controlled public pilot
Only after a separate explicit approval, publish a limited curated catalog from JAMALCO-controlled infrastructure and verify real playback from external networks. Keep uploads restricted and enforce capacity limits.

### Stage F — scale under JAMALCO control
Scale by adding JAMALCO-owned or explicitly JAMALCO-controlled compute, storage, and network capacity. Each additional site or server must preserve data portability, security, backups, and cost approval.

## 10. Acceptance criteria

GAMGAM Video is not considered live until evidence demonstrates:

- A real authorized source file is stored on JAMALCO-controlled media storage.
- FFmpeg produces verified playback renditions and HLS manifests.
- GAMGAM catalog records and rights status are stored in the separate Video catalog.
- The GAMGAM player successfully plays the real video on Android and desktop.
- Playback works from an external network after an approved public deployment.
- Access controls, takedown, deletion, backups, restoration, and operational monitoring are tested.
- Actual storage, bandwidth, and concurrent-viewer capacity are measured.
- No third-party managed video or cloud object-storage service is required for the media path.
- No spending, billing, or production activation occurred without separate approval.

## 11. Immediate next step

Start with source-code foundations and a no-cost inventory of existing JAMALCO-controlled equipment. The public media server cannot be honestly promised until an existing suitable host and its upload bandwidth are verified. If no such equipment exists, keep the product in local development and present the hardware/network requirements for a later owner decision.
