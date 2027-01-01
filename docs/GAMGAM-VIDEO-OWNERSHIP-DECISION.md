# GAMGAM Video — Owner Decision: GAMGAM-Controlled Product

**Status:** Owner decision recorded; infrastructure/provider selection remains pending.
**Owner:** GAMGAM / JAMALCO

## Decision

GAMGAM Video must be a product owned and controlled by GAMGAM. Its core product experience must not depend on another consumer video application or require users to leave GAMGAM to use the service.

This decision covers product and operational control. It does not require JAMALCO to own physical data centers or prohibit using infrastructure vendors. A vendor may be evaluated as a technical service provider only where GAMGAM retains control of its product, data, access policies, operational limits, and a viable export/migration path.

## Ownership requirements

- GAMGAM owns the application code, product identity, user experience, domain model, and release decisions.
- GAMGAM controls the video catalog, public metadata, lifecycle states, and publishing decisions.
- Media storage and delivery must be selected through an explicit architecture decision that documents data control, privacy, security, portability, availability, and full lifecycle cost.
- Provider lock-in must be minimized through documented interfaces, exportable metadata, and a tested migration/deletion strategy.
- Third-party embeds or links must not be treated as the core product playback architecture.
- Account remains the sole identity authority; Video must not create a duplicate identity system or use Nakla data.
- Search may index only approved public Video metadata under a documented integration contract.

## Real-product requirement

The delivered product must not present mock fixtures as real videos, creators, views, or playback. Internal test doubles may be used only in automated tests and must be clearly separated from product data.

A working interface or merged documentation is not evidence of real media playback. GAMGAM Video must not be called operational until its approved media path is implemented and end-to-end playback is verified.

## Explicitly not approved by this decision

This decision does not select or authorize any storage, streaming, transcoding, CDN, database, queue, vendor account, R2 bucket, DNS change, production deployment, secret, paid plan, billing setting, or automatic charge.

No infrastructure resource is to be created or activated, and no payment details are to be entered, without separate explicit approval after a documented cost and risk review.

## Next engineering step

Prepare a provider-neutral owned-media architecture proposal. Compare feasible storage, processing, and delivery designs, including free-tier limits, bandwidth/egress, transcoding, abuse exposure, deletion, export, and worst-case cost. Recommend one design with a clear cost ceiling and fail-closed behavior. Bring that proposal for owner approval before provisioning.

The implementation sequence must then deliver a real GAMGAM-owned application and verify real playback against the approved media path; mock-only product delivery is not acceptable.
