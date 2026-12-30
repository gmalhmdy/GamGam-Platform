import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { chromium } from "playwright";

const root = new URL("../../../apps/gamgam-ai/web/", import.meta.url);
// Keep this host identical to API_BASE in apps/gamgam-ai/web/app.js.
const apiBase = "https://gamgam-ai-api.gmalhmedy201077.workers.dev";

async function createPage(browser, { chatResponse } = {}) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const [html, app, css] = await Promise.all([
    readFile(new URL("index.html", root), "utf8"),
    readFile(new URL("app.js", root), "utf8"),
    readFile(new URL("styles.css", root), "utf8")
  ]);

  // Keep browser acceptance tests fully offline: mock fetch before app.js runs.
  // This avoids CORS/opaque-origin differences caused by loading markup with setContent().
  await page.setContent(html
    .replace('<link rel="stylesheet" href="styles.css">', "")
    .replace('<script defer src="app.js"></script>', ""));
  await page.addStyleTag({ content: css });
  await page.evaluate(({ apiBase, chatResponse }) => {
    window.fetch = async (input) => {
      const url = String(input);
      if (url === apiBase + "/health") {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            service: "GAMGAM AI API",
            status: "ready",
            provider_connected: true,
            billing_enabled: false
          })
        };
      }
      if (url === apiBase + "/api/ai/v1/chat") {
        const status = chatResponse?.status ?? 200;
        return {
          ok: status >= 200 && status < 300,
          status,
          json: async () => chatResponse?.body ?? {
            status: "completed",
            answer: "أهلًا! أقدر أساعدك في سؤالك."
          }
        };
      }
      throw new Error("Unexpected network request in offline browser test: " + url);
    };
  }, { apiBase, chatResponse });
  await page.addScriptTag({ content: app });
  await page.locator("#service-status").waitFor();
  await page.waitForFunction(() =>
    document.querySelector("#service-status")?.textContent.includes("الخادم متصل")
  );
  return page;
}

test("GAMGAM AI browser chat works on a mobile viewport with a controlled API response", async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await createPage(browser);
    assert.equal(await page.locator("html").getAttribute("dir"), "rtl");
    assert.equal(await page.locator("html").getAttribute("lang"), "ar");
    const input = page.locator("#message");
    await input.fill("اشرح لي يعني إيه ذكاء اصطناعي؟");
    assert.equal(await page.locator("#counter").textContent(), "30 / 6000");
    await page.getByRole("button", { name: "إرسال الرسالة" }).click();
    await page.getByText("أهلًا! أقدر أساعدك في سؤالك.").waitFor();
    assert.equal(await page.locator(".user-message .message-body").textContent(), "اشرح لي يعني إيه ذكاء اصطناعي؟");
    assert.equal(await page.locator(".assistant-message .message-body").textContent(), "أهلًا! أقدر أساعدك في سؤالك.");
    await page.getByRole("button", { name: "محادثة جديدة" }).click();
    assert.equal(await page.locator(".chat-message").count(), 0);
    assert.equal(await input.inputValue(), "");
    await page.close();
  } finally {
    await browser.close();
  }
});

test("GAMGAM AI browser chat explains quota exhaustion and marks the response as an error", async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await createPage(browser, {
      chatResponse: {
        status: 429,
        body: { status: "error", error: { code: "QUOTA_EXCEEDED" } }
      }
    });
    await page.locator("#message").fill("اختبار الحصة المجانية");
    await page.getByRole("button", { name: "إرسال الرسالة" }).click();
    await page.getByText("وصلنا إلى الحد اليومي المجاني. لا توجد ترقية تلقائية.").waitFor();
    assert.equal(await page.locator(".user-message .message-body").textContent(), "اختبار الحصة المجانية");
    assert.equal(await page.locator(".assistant-message").getAttribute("data-state"), "error");
    await page.close();
  } finally {
    await browser.close();
  }
});
