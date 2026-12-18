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
  // Voice stays disabled until real STT and TTS adapters are implemented.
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
    apiAvailable = response.ok && health.service === "GAMGAM AI API";
    if (apiAvailable && health.provider_connected === false) {
      setStatus("الخادم متصل · المحادثة متوقفة مؤقتًا");
      availabilityNote.textContent = "اتصال الواجهة بخادم GAMGAM نجح. لكن مزود الذكاء الاصطناعي لم يُفعّل بعد؛ لذلك لن تظهر إجابة قبل اعتماد حل مجاني مستدام واختباره.";
    } else if (apiAvailable) {
      setStatus("الخادم متصل");
      availabilityNote.textContent = "الخادم متصل. يمكنك إرسال رسالتك.";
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
  availabilityNote.textContent = "يتم إرسال الرسالة إلى خادم GAMGAM فقط. لا يتم حفظ سجل المحادثة.";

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
    } else if (result.error && result.error.code === "BUDGET_PAUSED") {
      availabilityNote.textContent = "وصلت رسالتك إلى الخادم، لكن المحادثة متوقفة مؤقتًا لحماية الخطة المجانية. لم يتم استدعاء أي مزود ولم تُفرض أي رسوم.";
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
