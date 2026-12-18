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

test("first interface exposes text and push-to-talk controls", () => {
  assert.match(html, /id="message"/);
  assert.match(html, /id="voice-button"/);
  assert.match(html, /اضغط للتحدث/);
  assert.match(html, /اكتشاف اللغة تلقائيًا/);
});

test("interface connects only to the GAMGAM Worker and never simulates replies", () => {
  assert.ok(app.includes('const API_BASE = "https://gamgam-ai-api.gmalhmedy201077.workers.dev"'));
  assert.ok(app.includes('fetch(API_BASE + "/health"'));
  assert.ok(app.includes('fetch(API_BASE + "/api/ai/v1/chat"'));
  assert.match(app, /BUDGET_PAUSED/);
  assert.match(app, /voiceButton\.disabled = true/);
  assert.doesNotMatch(app, /localStorage|sessionStorage/);
});

test("free-plan and privacy commitments are visible", () => {
  assert.match(html, /الخطة المجانية/);
  assert.match(html, /لا نحفظ المحادثات أو التسجيلات افتراضيًا/);
  assert.match(html, /لن يتم تفعيل مزود مدفوع/);
});
