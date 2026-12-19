"use strict";

const API_BASE = "https://gamgam-ai-api.gmalhmedy201077.workers.dev";
const message = document.getElementById("message");
const counter = document.getElementById("counter");
const composer = document.getElementById("composer");
const status = document.getElementById("service-status");
const availabilityNote = document.getElementById("availability-note");
const sendButton = document.getElementById("send-button");
const voiceButton = document.getElementById("voice-button");\nconst messageList = document.getElementById("message-list");\nconst welcome = document.getElementById("welcome");\nconst newChatButton = document.getElementById("new-chat");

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

function addMessage(role, text, state = "") {\n const article=document.createElement("article"); article.className="chat-message "+(role==="user"?"user-message":"assistant-message"); if(state) article.dataset.state=state;\n const label=document.createElement("span"); label.className="message-label"; label.textContent=role==="user"?"أنت":"GAMGAM AI";\n const body=document.createElement("p"); body.className="message-body"; body.textContent=text; article.append(label,body); messageList.append(article); welcome.hidden=true; return {article,body};\n}\nnewChatButton.addEventListener("click",()=>{if(sending)return;messageList.replaceChildren();welcome.hidden=false;message.value="";availabilityNote.textContent="بدأت محادثة جديدة. هذه الجلسة لا تُحفظ بعد إغلاق الصفحة.";updateComposerState();});\nasync function checkService() {
  try {
    const response = await fetch(API_BASE + "/health", { method: "GET", cache: "no-store" });
    const health = await response.json();
    apiAvailable = response.ok && health.service === "GAMGAM AI API" && health.provider_connected === true;
    if (apiAvailable) {
      setStatus("خادم الذكاء الاصطناعي متصل");
      availabilityNote.textContent = "تم الاتصال بخادم GAMGAM AI. فحص الاتصال لا يضمن نجاح تشغيل النموذج؛ سيتم التحقق عند إرسال أول رسالة."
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
      pending.body.textContent = result.answer;\n      delete pending.article.dataset.state;
      setStatus("وصل رد GAMGAM AI");
      message.value = "";
    } else if (result.error && result.error.code === "QUOTA_EXCEEDED") {
      pending.body.textContent = "وصلنا إلى الحد اليومي المجاني. ستعود الخدمة بعد إعادة ضبط الحصة؛ لا توجد ترقية تلقائية."; pending.article.dataset.state = "error";
      setStatus("انتهت الحصة المجانية اليوم");
    } else if (result.error && result.error.code === "BUDGET_PAUSED") {
      pending.body.textContent = "المحادثة متوقفة مؤقتًا لحماية الخطة المجانية."; pending.article.dataset.state = "error";
      setStatus("الخدمة متوقفة مؤقتًا");
    } else {
      const error = result && result.error && typeof result.error === "object" ? result.error : {};
      const requestId = typeof result.request_id === "string" ? result.request_id : "";
      const errorCode = typeof error.code === "string" ? error.code : "UNKNOWN_ERROR";
      const safeMessages = {
        INVALID_REQUEST: "بيانات الرسالة غير مكتملة أو غير صالحة.",
        MESSAGE_TOO_LARGE: "الرسالة أطول من الحد المسموح.",
        RATE_LIMITED: "طلبات كثيرة في وقت قصير. انتظر قليلًا ثم حاول.",
        QUOTA_EXCEEDED: "وصلنا إلى حد الاستخدام المجاني الحالي. لن يتم تحويلك إلى خطة مدفوعة.",
        BUDGET_PAUSED: "الخدمة متوقفة مؤقتًا لحماية الخطة المجانية.",
        PROVIDER_TIMEOUT: "تأخر رد نموذج الذكاء الاصطناعي.",
        PROVIDER_UNAVAILABLE: "وصل الطلب إلى الخادم، لكن نموذج الذكاء الاصطناعي لم يُكمل الرد.",
        ORIGIN_NOT_ALLOWED: "تم رفض مصدر الطلب بسبب إعدادات الأمان.",
        UNKNOWN_ERROR: "تعذر إكمال الطلب بسبب خطأ غير معروف."
      };
      const diagnostic = [
        safeMessages[errorCode] || safeMessages.UNKNOWN_ERROR,
        "رمز الخطأ: " + errorCode,
        requestId ? "رقم الطلب: " + requestId : ""
      ].filter(Boolean).join("\n");
      pending.body.textContent = diagnostic; pending.article.dataset.state = "error";
      setStatus("لم يكتمل الطلب · " + errorCode);
    }
  } catch {
    pending.body.textContent = "انقطع الاتصال أثناء إرسال الرسالة. يمكنك المحاولة مرة أخرى."; pending.article.dataset.state = "error";
    setStatus("مشكلة في الاتصال");
  } finally {
    sending = false;
    updateComposerState();
  }
});

updateComposerState();
checkService();
