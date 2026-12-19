"use strict";
const API_BASE = "https://gamgam-ai-api.gmalhmedy201077.workers.dev";
const message = document.getElementById("message");
const counter = document.getElementById("counter");
const composer = document.getElementById("composer");
const status = document.getElementById("service-status");
const availabilityNote = document.getElementById("availability-note");
const sendButton = document.getElementById("send-button");
const voiceButton = document.getElementById("voice-button");
const messageList = document.getElementById("message-list");
const welcome = document.getElementById("welcome");
const newChatButton = document.getElementById("new-chat");
const libraryPage = document.getElementById("library-page");
const assistantCard = document.querySelector(".assistant-card");
const openLibraryButton = document.getElementById("open-library");
const backToChatButton = document.getElementById("back-to-chat");
function showLibrary() { assistantCard.hidden = true; libraryPage.hidden = false; window.scrollTo({ top: 0, behavior: "smooth" }); }
function showChat() { libraryPage.hidden = true; assistantCard.hidden = false; window.scrollTo({ top: assistantCard.getBoundingClientRect().top + window.scrollY - 12, behavior: "smooth" }); }
openLibraryButton.addEventListener("click", showLibrary);
backToChatButton.addEventListener("click", showChat);
let apiAvailable = false;
let sending = false;
function updateComposerState() { counter.textContent = message.value.length + " / 6000"; sendButton.disabled = !apiAvailable || sending || !message.value.trim(); voiceButton.disabled = true; }
function addMessage(role, value, state) {
 const article = document.createElement("article");
 article.className = "chat-message " + (role === "user" ? "user-message" : "assistant-message");
 if (state) article.dataset.state = state;
 const label = document.createElement("span"); label.className = "message-label"; label.textContent = role === "user" ? "أنت" : "GAMGAM AI";
 const body = document.createElement("p"); body.className = "message-body"; body.textContent = value;
 article.append(label, body); messageList.append(article); welcome.hidden = true;
 return { article, body };
}
newChatButton.addEventListener("click", () => { if (sending) return; messageList.replaceChildren(); welcome.hidden = false; message.value = ""; updateComposerState(); });
async function checkService() {
 try { const response = await fetch(API_BASE + "/health", { cache: "no-store" }); const health = await response.json(); apiAvailable = response.ok && health.service === "GAMGAM AI API" && health.provider_connected === true; status.textContent = apiAvailable ? "الخادم متصل" : "الخدمة غير جاهزة"; availabilityNote.textContent = apiAvailable ? "تم الاتصال بخادم GAMGAM AI. لا يمكن معرفة المتبقي من الحصة المجانية إلا عند إرسال طلب." : "تعذر تأكيد جاهزية خدمة الذكاء الاصطناعي. حاول تحديث الصفحة بعد قليل."; }
 catch { apiAvailable = false; status.textContent = "تعذر الاتصال بالخادم"; availabilityNote.textContent = "لم نتمكن من الوصول إلى خادم GAMGAM AI. لم يتم إرسال رسالتك."; }
 updateComposerState();
}
message.addEventListener("input", updateComposerState);
composer.addEventListener("submit", async (event) => {
 event.preventDefault(); const prompt = message.value.trim(); if (!prompt || !apiAvailable || sending) return;
 addMessage("user", prompt); const pending = addMessage("assistant", "جارٍ تجهيز الرد…", "pending");
 sending = true; message.value = ""; updateComposerState();
 try {
  const response = await fetch(API_BASE + "/api/ai/v1/chat", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ request_id: createRequestId(), message: prompt, locale: navigator.language || "ar-EG", task: "chat" }) });
  const result = await response.json();
  if (response.ok && result.status === "completed" && typeof result.answer === "string") { pending.body.textContent = result.answer; delete pending.article.dataset.state; }
  else { const code = result && result.error && result.error.code ? result.error.code : "UNKNOWN_ERROR"; pending.body.textContent = code === "QUOTA_EXCEEDED" ? "وصلنا إلى الحد اليومي المجاني. لا توجد ترقية تلقائية." : code === "BUDGET_PAUSED" ? "الخدمة متوقفة مؤقتًا لحماية الخطة المجانية." : "تعذر إكمال الطلب. حاول مرة أخرى بعد قليل."; pending.article.dataset.state = "error"; }
 } catch { pending.body.textContent = "انقطع الاتصال أثناء إرسال الرسالة. يمكنك المحاولة مرة أخرى."; pending.article.dataset.state = "error"; }
 finally { sending = false; updateComposerState(); }
});
function createRequestId() { return globalThis.crypto && crypto.randomUUID ? crypto.randomUUID() : "gamgam-" + Date.now(); }
updateComposerState(); checkService();