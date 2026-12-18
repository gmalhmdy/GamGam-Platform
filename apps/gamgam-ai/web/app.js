"use strict";

// The interface intentionally does not simulate AI replies or record audio.
// It becomes interactive only after a real same-origin service is implemented.
const message = document.getElementById("message");
const counter = document.getElementById("counter");
const composer = document.getElementById("composer");
const status = document.getElementById("service-status");
const sendButton = document.getElementById("send-button");
const voiceButton = document.getElementById("voice-button");

function updateComposerState() {
  const length = message.value.length;
  counter.textContent = new Intl.NumberFormat("ar-EG").format(length) + " / 6000";
  // No API endpoint exists yet, so sending remains unavailable by design.
  sendButton.disabled = true;
  voiceButton.disabled = true;
}

message.addEventListener("input", updateComposerState);
composer.addEventListener("submit", (event) => {
  event.preventDefault();
  status.setAttribute("aria-label", "خدمة الذكاء الاصطناعي غير متصلة بعد");
});

updateComposerState();
