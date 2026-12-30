# GAMGAM AI — release checklist

## Text v1 acceptance

- [ ] Worker health reports the expected model, 512-token output limit, and `billing_enabled=false`.
- [ ] Chat endpoint accepts valid JSON only, enforces the 6,000-character message limit, rejects unapproved browser origins, and returns safe errors.
- [ ] A real, authorized smoke test confirms one Arabic prompt and one non-Arabic prompt produce complete responses. Automated deploy checks must not call inference or consume the shared daily quota.
- [ ] Confirm the actual Cloudflare free allocation and usage behavior in the account dashboard; the health endpoint does not report remaining quota.
- [ ] Review abuse controls before exposing the unauthenticated inference endpoint broadly. CORS is not authentication and does not stop non-browser clients.
- [ ] Test the deployed interface on a mobile browser and desktop browser, including offline, quota-exhausted, and provider-unavailable states.
- [ ] Confirm no prompt or response content is written to application logs or persistent storage.

## Automated coverage

- Chromium browser tests exercise the mobile text-chat flow, language/RTL presentation, new-chat reset, and quota-exhausted UI using a mocked API response. These tests do not call the live model and do not consume the shared Workers AI allocation.
- Worker unit tests exercise request validation, model binding, safe errors, quota mapping, CORS behavior, and prompt-language instructions with a mocked AI binding. They do not prove live model answer quality.

## Explicitly outside text v1 / not complete

- Account-linked persistent conversation history and cross-device synchronization.
- Private conversation library, deletion, backup, and restore.
- Speech-to-text and text-to-speech.
- Any public claim that administrator access is technically restricted until the account, storage, authorization, and audit controls are implemented and tested.

## Release rule

A successful GitHub Actions run proves only the checks performed by that workflow. It does not prove answer quality, remaining free quota, abuse resistance, persistent privacy, or full product completion. Do not mark GAMGAM AI fully complete until all applicable acceptance gates above are evidenced.
