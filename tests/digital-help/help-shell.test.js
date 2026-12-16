const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "../..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");

test("Help shell remains Arabic RTL and loads Wi-Fi source before the app", () => {
  const html = read("apps/digital-help/index.html");
  assert.match(html, /<html lang="ar" dir="rtl">/);
  const wifiScript = html.indexOf('<script src="./wifi-guide.js" defer></script>');
  const appScript = html.indexOf('<script src="./app.js" defer></script>');
  assert.notEqual(wifiScript, -1);
  assert.notEqual(appScript, -1);
  assert.ok(wifiScript < appScript, "Wi-Fi guide must load before app.js");
});

test("Help exposes six unique topics with five draft guides and one preparation state", () => {
  const app = read("apps/digital-help/app.js");
  const topicsBlock = app.match(/const topics = \[([\s\S]*?)\n\];/);
  assert.ok(topicsBlock, "topics declaration exists");
  const ids = [...topicsBlock[1].matchAll(/\bid:\s*"([^"]+)"/g)].map((match) => match[1]);
  assert.equal(ids.length, 6);
  assert.equal(new Set(ids).size, 6);
  assert.equal((topicsBlock[1].match(/hasDraft:\s*true/g) || []).length, 5);
  assert.equal((topicsBlock[1].match(/hasDraft:\s*false/g) || []).length, 1);
  assert.match(app, /const wifiGuide = window\.GAMGAM_WIFI_GUIDE;/);
  assert.match(app, /مسودة للمراجعة/);
  assert.match(app, /أوقف Wi‑Fi مؤقتًا حتى تتحقق من ظهور مؤشر بيانات الهاتف/);
  assert.match(app, /متجر الشركة المصنّعة الموثوق/);
  assert.match(app, /support\.google\.com\/googleplay\/answer\/14122894/);
  assert.doesNotMatch(app, /support\.google\.com\/googleplay\/answer\/7513003/);
  const styles = read("apps/digital-help/styles.css");
  assert.ok(styles.includes(".status-pill { display: inline-block; padding: 3px 10px; border-radius: 30px; background: #eef2f8;"));
  assert.ok(!styles.includes(".status-pill { display: inline-block; padding: 3px 10px; border-radius: 30px; background: #e8f4ec;"));
});
