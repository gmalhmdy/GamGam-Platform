import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const root = new URL("../../apps/gamgam-ai/web/", import.meta.url);
const [html, app, css] = await Promise.all([
  readFile(new URL("index.html", root), "utf8"),
  readFile(new URL("app.js", root), "utf8"),
  readFile(new URL("styles.css", root), "utf8")
]);

test("AI interface declares Arabic RTL and mobile support", () => {
  assert.match(html, /<html lang="ar" dir="rtl">/);
  assert.match(html, /name="viewport"/);
  assert.ok(css.includes("@media(max-width:640px)"));
});

test("first interface exposes text and disabled push-to-talk controls", () => {
  assert.match(html, /id="message"/);
  assert.match(html, /id="voice-button"/);
  assert.match(html, /الصوت غير متاح حاليًا/);
  assert.match(html, /اكتشاف اللغة تلقائيًا/);
});

test("interface connects only to the GAMGAM Worker and never simulates replies", () => {
  assert.ok(app.includes('const API_BASE = "https://gamgam-ai-api.gmalhmedy201077.workers.dev"'));
  assert.ok(app.includes('fetch(API_BASE + "/health"'));
  assert.ok(app.includes('fetch(API_BASE + "/api/ai/v1/chat"'));
  assert.match(app, /QUOTA_EXCEEDED/);
  assert.match(app, /BUDGET_PAUSED/);
  assert.match(app, /voiceButton\.disabled = true/);
  assert.doesNotMatch(app, /localStorage|sessionStorage/);
});

test("free quota and provider processing disclosures are visible", () => {
  assert.match(html, /حصة مجانية محدودة/);
  assert.match(html, /تُرسل الرسالة إلى نموذج Cloudflare لمعالجتها/);
  assert.match(html, /لا توجد فوترة أو خطة مدفوعة مفعّلة/);
});

test("conversation workspace renders each user and assistant turn separately", () => {
  assert.match(html, /id="message-list"/);
  assert.match(html, /id="new-chat"/);
  assert.match(html, /مكتبة المحادثات/);
  assert.match(app, /function addMessage/);
  assert.match(app, /pending\.body\.textContent = result\.answer/);
  assert.match(app, /messageList\.replaceChildren\(\)/);
  assert.match(css, /\.message-list/);
});

test("privacy promise is positive and cloud library is not falsely presented as active", () => {
  assert.match(html, /لا تُحفظ المحادثات على خوادم GAMGAM حاليًا/);
  assert.match(html, /لن نعلن ضمانًا نهائيًا قبل اختبار الصلاحيات والتشفير/);
  assert.match(html, /الحفظ السحابي وتسجيل الدخول والنسخ الاحتياطية غير مفعّلة حاليًا/);
  assert.doesNotMatch(html, /التجسس|التجسس عليك|محادثاتك في مساحتك الخاصة/);
});

test("service status explains that free quota cannot be confirmed by health check", () => { assert.match(app, /لا يمكن معرفة المتبقي من الحصة المجانية إلا عند إرسال طلب/); assert.match(app, /لم يتم إرسال رسالتك/); });
