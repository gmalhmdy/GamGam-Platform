"use strict";

const API_BASE = "https://gamgam-ai-api.gmalhmedy201077.workers.dev";
const message = document.getElementById("message");
const counter = document.getElementById("counter");
const composer = document.getElementById("composer");
const status = document.getElementById("service-status");
const availabilityNote = document.getElementById("availability-note");
const sendButton = document.getElementById("send-button");
const voiceButton = document.getElementById("voice-button");

let apiAvailable = false;
let sending = false;

function setStatus(text) {
  status.textContent = text;
}

function updateComposerState() {
  counter.textContent = new Intl.NumberFormat("ar-EG").format(message.value.length) + " / 6000";
  sendButton.disabled = !apiAvailable || sending || !message.value.trim();
  voiceButton.disabled = true;
}

function createRequestId() {
  if (globalThis.crypto && typeof globalThis.crypto.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }
  return "gamgam-" + Date.now() + "-" + Math.random().toString(16).slice(2);
}

async function checkService() {
  try {
    const response = await fetch(API_BASE + "/health", { method: "GET", cache: "no-store" });
    const health = await response.json();
    apiAvailable = response.ok && health.service === "GAMGAM AI API" && health.provider_connected === true;
    if (apiAvailable) {
      setStatus("النموذج متصل · ضمن الحصة المجانية");
      availabilityNote.textContent = "GAMGAM AI جاهز للرد النصي. تُرسل رسالتك إلى نموذج Cloudflare لمعالجتها، ولا يحفظ GAMGAM سجل المحادثة.";
    } else if (response.ok) {
      setStatus("الخدمة متوقفة مؤقتًا");
      availabilityNote.textContent = "خادم GAMGAM متصل، لكن نموذج الذكاء الاصطناعي غير جاهز حاليًا.";
    } else {
      setStatus("الخدمة غير متاحة");
      availabilityNote.textContent = "تعذر التحقق من خدمة GAMGAM AI. حاول تحديث الصفحة بعد قليل.";
    }
  } catch {
    apiAvailable = false;
    setStatus("تعذر الاتصال بالخادم");
    availabilityNote.textContent = "لم نتمكن من الوصول إلى خادم GAMGAM AI. تحقق من الاتصال بالإنترنت ثم أعد المحاولة.";
  }
  updateComposerState();
}

message.addEventListener("input", updateComposerState);

composer.addEventListener("submit", async (event) => {
  event.preventDefault();
  const text = message.value.trim();
  if (!text || !apiAvailable || sending) return;

  sending = true;
  updateComposerState();
  setStatus("جارٍ إرسال رسالتك إلى GAMGAM");

  try {
    const response = await fetch(API_BASE + "/api/ai/v1/chat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        request_id: createRequestId(),
        message: text,
        locale: navigator.language || "ar-EG",
        task: "chat"
      })
    });
    const result = await response.json();

    if (response.ok && result.status === "completed" && typeof result.answer === "string") {
      availabilityNote.textContent = result.answer;
      setStatus("وصل رد GAMGAM AI");
      message.value = "";
    } else if (result.error && result.error.code === "QUOTA_EXCEEDED") {
      availabilityNote.textContent = "وصلنا إلى الحد اليومي المجاني لدى Cloudflare. ستعود الخدمة بعد إعادة ضبط الحصة اليومية؛ لن يتم تحويلك إلى خطة مدفوعة.";
      setStatus("انتهت الحصة المجانية اليوم");
    } else if (result.error && result.error.code === "BUDGET_PAUSED") {
      availabilityNote.textContent = "المحادثة متوقفة مؤقتًا لحماية الخطة المجانية. لم يتم استدعاء النموذج.";
      setStatus("الخدمة متوقفة مؤقتًا");
    } else {
      availabilityNote.textContent = (result.error && result.error.message) || "تعذر إكمال الطلب. حاول لاحقًا.";
      setStatus("لم يكتمل الطلب");
    }
  } catch {
    availabilityNote.textContent = "انقطع الاتصال أثناء إرسال الرسالة. لم نتمكن من تأكيد استلامها؛ يمكنك المحاولة مرة أخرى.";
    setStatus("مشكلة في الاتصال");
  } finally {
    sending = false;
    updateComposerState();
  }
});

updateComposerState();
checkService();
