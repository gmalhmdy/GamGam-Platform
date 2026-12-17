const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "../../apps/digital-help/security");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const script = fs.readFileSync(path.join(root, "security.js"), "utf8");
const roadmap = fs.readFileSync(path.join(__dirname, "../../docs/GAMGAM-OWNED-PRODUCTS-ROADMAP.md"), "utf8");

test("Security Center clearly discloses that it is not antivirus or a device scan", () => {
  assert.match(html, /ليست فحصًا تقنيًا للجهاز/);
  assert.match(html, /لا تكتشف الفيروسات أو تزيلها/);
  assert.match(html, /لا ترفع بياناتك/);
});

test("Security Center includes eight actionable local checklist items", () => {
  assert.equal((html.match(/data-check="/g) || []).length, 8);
  assert.match(html, /Play Protect/);
  assert.match(html, /أذونات التطبيقات/);
  assert.match(html, /التحقق بخطوتين/);
});

test("Checklist progress is accessible and resettable", () => {
  assert.match(html, /role="progressbar"/);
  assert.match(html, /aria-valuenow="0"/);
  assert.match(html, /id="reset-checklist"/);
  assert.match(script, /addEventListener\("change", updateProgress\)/);
  assert.match(script, /item.checked = false/);
  assert.match(script, /لا يعني أن الجهاز خالٍ من الفيروسات/);
});

test("External security references use HTTPS and safe new-tab attributes", () => {
  const links = [...html.matchAll(/<a href="(https:[^"]+)" target="_blank" rel="noopener noreferrer">/g)];
  assert.ok(links.length >= 3);
  for (const [, url] of links) assert.equal(new URL(url).protocol, "https:");
});

test("Roadmap keeps proposed GAMGAM services distinct from implemented products", () => {
  assert.match(roadmap, /لا تعني أن الخدمات المدرجة أصبحت متاحة/);
  assert.match(roadmap, /GAMGAM Update/);
  assert.match(roadmap, /GAMGAM Browser/);
  assert.match(roadmap, /GAMGAM Drive/);
  assert.match(roadmap, /GAMGAM Maps/);
  assert.match(roadmap, /محرك كشف موثوق/);
});
