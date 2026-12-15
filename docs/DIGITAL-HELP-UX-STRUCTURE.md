# GAMGAM Digital Help — Mobile UX Structure

**Status:** Design specification for review; no application code or deployment is included.  
**Pilot:** Arabic-first Digital Help for Android users in Egypt.  
**Direction:** Mobile first, right-to-left, lightweight, usable on slow mobile connections.  
**Technology boundary:** This document does not select a framework, hosting provider, database, analytics service, or paid product.

## 1. Experience goal

A visitor should be able to identify a common phone or internet problem, open a relevant guide, follow safe steps, and understand when to contact the responsible provider — without creating an account.

GAMGAM is the product and the guide publisher. Third-party support pages are cited sources, not the product experience itself.

## 2. Navigation model

Keep the pilot deliberately small:

1. **الرئيسية** — a short explanation and the six help topics.
2. **موضوع المساعدة** — a focused topic list or symptom chooser.
3. **الدليل** — one problem, its steps, expected results, and escalation route.
4. **المصادر الرسمية** — the official references used by the guide, opened only when the visitor chooses.
5. **إرسال ملاحظة** — optional feedback, enabled only after a safe destination, owner, retention period, and privacy notice are approved.

Do not add registration, profiles, social feed, public comments, payments, or a general search engine to this pilot.

## 3. Home page structure

From top to bottom:

- GAMGAM wordmark and the title **المساعدة الرقمية**.
- One-line promise: **خطوات عربية واضحة لمشكلات الهاتف والإنترنت.**
- A short scope note: GAMGAM guides and explains; it does not remotely repair networks, access accounts, or recover passwords.
- Six large, clearly named topic links:
  1. مشكلة اتصال Wi‑Fi
  2. بيانات الهاتف والإنترنت
  3. تنزيل التطبيقات الرسمية
  4. تحديث التطبيقات
  5. المتصفح والبحث ومشاهدة الفيديو
  6. تسجيل الدخول واسترداد الحساب بأمان
- A visible safety reminder: **لا تشارك كلمة المرور أو رمز التحقق مع أي شخص.**
- A small footer for about, privacy information, and source policy when those pages are ready.

The first screen should make the six topics discoverable without requiring sign-in or a large hero image.

## 4. Guide page structure

Every guide follows the same order:

1. **عنوان المشكلة** — plain language, not a technical error code alone.
2. **هل هذه هي مشكلتك؟** — short symptom choices that route to the relevant section.
3. **قبل البدء** — prerequisites and safety warnings.
4. **الخطوات** — numbered, one action per step.
5. **ماذا تتوقع؟** — expected result after important actions.
6. **إذا لم تنجح** — safe next check and who can help.
7. **المصادر الرسمية** — named source links and last-reviewed date.
8. **هل أفادك الدليل؟** — optional feedback only when the feedback process has been approved.

Do not hide important warnings in accordions or footnotes. Do not make an external provider link look like a GAMGAM-owned service.

## 5. Visual and interaction rules

- Arabic-first with correct right-to-left reading order.
- One main column on phone screens; no horizontal scrolling.
- Large readable text, clear spacing, and tap targets suitable for touch.
- Use short sentences and explain unavoidable technical terms in Arabic.
- Keep pages light: text first, no autoplay video, and no large images required to understand a step.
- Make links visibly distinguishable from ordinary text.
- Show the guide title and a clear way back to the topic list.
- Avoid misleading status labels such as “تم الحل” unless the visitor explicitly reports that outcome.
- Preserve the user's place when moving from a guide to an official source and returning, where the implementation allows it.

## 6. Feedback and privacy boundary

Feedback must remain disabled until all of the following are decided and documented:

- The destination and access controls for reports.
- The person responsible for reviewing reports.
- The minimum fields required.
- A retention and deletion period.
- A plain-Arabic privacy notice shown before submission.

When enabled, feedback is optional and must not request passwords, one-time codes, recovery codes, phone numbers, account IDs, precise location, identity documents, payment details, or private screenshots. Prefer a guide identifier, a simple helpful/not-helpful choice, and an optional description that warns users not to include personal information.

## 7. Mobile acceptance checks

The design is ready to move to implementation only when a reviewer confirms:

- [ ] A visitor can identify all six topics from the home page.
- [ ] A visitor can open and return from a guide without losing the topic context.
- [ ] Arabic text reads right-to-left on a narrow Android screen.
- [ ] No horizontal scrolling is needed at common phone widths.
- [ ] Guide steps, warnings, expected results, and escalation routes are visually distinct.
- [ ] External sources are clearly identified as third-party official support pages.
- [ ] The essential experience remains understandable with images disabled and on a slow connection.
- [ ] No registration or sensitive personal data is required to read guides.
- [ ] Feedback remains unavailable until its privacy and operational requirements are approved.
- [ ] At least one representative Android phone is used for hands-on review before public release.

## 8. Explicit exclusions

This design is only for the first Digital Help pilot. It does not define or implement GAMGAM Video, GAMGAM Share, a browser, independent search index, maps, user profiles, job listings, payments, or a general social platform. Those remain separate product workstreams with independent discovery and readiness checks.

## 9. Next decision

Review and approve this page structure before selecting an implementation stack. After approval, compare no-cost/low-cost implementation options, document their limits and operating costs, and obtain explicit approval before any paid commitment.
