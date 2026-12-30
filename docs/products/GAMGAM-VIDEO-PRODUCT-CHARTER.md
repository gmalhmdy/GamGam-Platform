# GAMGAM Video — Product Charter (Planning Draft)

**Status:** Planning draft only — not an implementation or launch approval.  
**Owner:** GAMGAM / JAMALCO  
**Date:** 2026-12-30  
**Delivery position:** Application 7 in the approved GAMGAM-owned application sequence. GAMGAM AI remains the active implementation track until its acceptance gates are closed.

## 1. Product intent

GAMGAM Video is intended to be GAMGAM's owned video experience: a place where people can discover and watch videos, and where eligible creators can publish content they own or are authorized to distribute.

The product must be more than a catalog of external video links. At the same time, GAMGAM must not promise uploads, hosting, transcoding, streaming, or unlimited storage until the technical design, rights process, safety controls, and actual operating costs are approved.

## 2. Product principles

- Arabic-first and right-to-left, responsive on phones and desktop; additional languages can follow.
- Clear creator identity and content ownership/permission.
- Respect copyright, privacy, consent, and removal requests.
- No misleading view counts, popularity rankings, creator earnings, verification badges, or moderation claims without real evidence.
- No public upload until abuse reporting, moderation operations, and removal workflows are ready.
- Keep private account data and private media separate from public discovery and search.
- No paid provider, paid plan, billing, or recurring commitment without explicit owner approval.
- No use of Nakla systems, databases, credentials, or data.

## 3. Proposed MVP boundary — requires owner approval

A narrow first release may include:
- A public video discovery page with a small, curated set of approved videos.
- A video detail/watch page with title, creator/publisher, description, publication date, and clear source/rights information.
- Creator submission only after account identity, ownership declarations, review, and moderation workflows are ready.
- Basic categories and search over approved public metadata.
- A clear report-content and request-removal path.

Not included in the first release unless separately approved:
- Live streaming, stories, short-form editing tools, public direct messages, monetization, advertising, subscriptions, creator payouts, music licensing marketplace, automatic content recommendations, or unrestricted public uploads.
- Claims of DRM, copyright detection, AI moderation, or automatic safety scanning unless implemented and independently tested.

## 4. Rights, consent, and provenance

Before a video can be published, the workflow must record:
- The uploader's identity and authority to submit the video.
- Whether the uploader owns the recording or has permission for every relevant element, including music, footage, images, performances, and identifiable people where consent is required.
- A rights declaration, source/provenance record, and timestamped acceptance of the applicable terms.
- A repeatable process for copyright complaints, privacy complaints, takedown, appeal, and restoration after review.

A checkbox alone is not proof of ownership. High-risk or disputed content must remain unpublished until reviewed.

## 5. Upload and media-processing design — unresolved

The technical design must specify, and test:
- Allowed file types, codecs, dimensions, duration, and maximum upload size.
- Resumable upload, interrupted-upload cleanup, integrity checks, and malware/content validation boundaries.
- Safe media probing and transcoding profiles for mobile and desktop playback.
- Thumbnail generation, captions/subtitles, accessibility, and metadata extraction.
- Streaming format, adaptive bitrate strategy, range requests, caching, and playback compatibility.
- Failed-job retries, queue isolation, resource limits, observability without logging private media, and deletion of temporary artifacts.

No processing vendor or storage service is selected in this charter.

## 6. Storage, privacy, and security

Before any upload is enabled:
- Choose a storage architecture only after documenting free-tier limits, egress/bandwidth charges, operation costs, retention, deletion, and migration/exit options.
- Define public versus private media explicitly; enforce authorization server-side, not through hidden URLs or UI state.
- Use unguessable object identifiers and short-lived access where private media is involved.
- Prevent cross-account access and test isolation for upload, playback, metadata, thumbnails, and deletion.
- Define retention, account deletion, user export, abuse evidence handling, backups, and restore.
- Keep secrets and signed URLs out of logs, analytics, and client-visible diagnostics.
- Review upload abuse, malware, illegal content, impersonation, harassment, child safety, and non-consensual intimate imagery risks before public submissions.

Cloudflare R2 is not approved or provisioned by this document. No bucket, domain, lifecycle rule, or billing setting may be created or changed without a separate explicit approval.

## 7. Moderation and operations

A launch plan must identify:
- Who reviews new creators and submitted videos.
- Which content categories are prohibited or restricted.
- Report categories, response targets, escalation, appeal, and repeat-offender handling.
- Copyright/privacy takedown handling and evidence retention.
- Emergency disable/unpublish controls and audit records.
- Human review capacity and expected operating load.

Do not label the service “moderated” or “safe” until these controls are operational and tested.

## 8. Cost model and launch gates

Estimate cost per hour uploaded and watched, including:
- Storage footprint and retention.
- Ingress/egress and playback bandwidth.
- Transcoding CPU/time and thumbnail/caption processing.
- Requests, metadata database, queue, monitoring, backups, and abuse review.
- Growth scenarios and worst-case abuse/viral traffic.

The release must have hard quotas for upload size, duration, per-account storage, concurrent processing, and playback/egress where supported. Exceeding a free allowance must fail closed; never silently enable billing or upgrade a plan.

## 9. Acceptance criteria before an MVP can be called ready

- Rights and consent workflow is documented and tested with valid, invalid, and disputed submissions.
- Upload constraints, processing, playback, retry, and cleanup tests pass on supported devices.
- Public/private authorization and cross-account isolation tests pass.
- Report, takedown, appeal, and emergency unpublish paths are operational.
- Accessibility, Arabic RTL, captions/subtitles behavior, and mobile performance are reviewed.
- Cost limits and free-tier behavior are verified against current provider terms.
- Production deployment and end-to-end upload/playback are independently verified.
- Privacy notice and user-facing limits accurately describe actual behavior.

## 10. Decisions still required from the product owner

1. Is the first audience general viewers, selected creators, or invited pilot creators?
2. Should the first release host GAMGAM-owned videos only, or allow approved external creators?
3. Which content categories and age restrictions apply?
4. What are the initial maximum duration, file size, and per-creator quota?
5. Is upload part of the first MVP, or should the first milestone be a curated watch/discovery experience?
6. What moderation capacity and removal-response commitment can GAMGAM actually provide?
7. What free-only infrastructure options meet the expected playback and storage needs without hidden or automatic charges?

These decisions must be made before selecting infrastructure or enabling uploads.

## 11. Explicit non-authorization

This planning draft does not authorize:
- R2 bucket creation, object storage, upload endpoints, media processing, or public playback infrastructure.
- DNS changes, production Worker changes, new secrets, external providers, paid services, billing, or upgrades.
- Public user registration, public uploads, or a production launch.

The next permitted work is documentation, threat modeling, architecture comparison, cost estimation using published free-tier limits, and local/mock tests that create no external resources.
