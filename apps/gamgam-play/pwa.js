"use strict";

(() => {
  const installButton = document.getElementById("install-app");
  const installStatus = document.getElementById("install-status");
  if (!installButton || !installStatus) return;

  let installPrompt = null;

  if ("serviceWorker" in navigator && location.protocol === "https:") {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js", { scope: "./" })
        .then(() => {
          installStatus.textContent = "يمكن تثبيت GAMGAM Play على جهازك واستخدام واجهته حتى عند ضعف الاتصال.";
        })
        .catch(() => {
          installStatus.textContent = "التثبيت غير متاح في هذا المتصفح حاليًا. يمكنك استخدام المتجر من الصفحة.";
        });
    }, { once: true });
  }

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    installPrompt = event;
    installButton.hidden = false;
    installStatus.textContent = "المتجر جاهز للتثبيت على جهازك.";
  });

  installButton.addEventListener("click", async () => {
    if (!installPrompt) {
      installStatus.textContent = "افتح قائمة المتصفح واختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية» إذا كان الخيار متاحًا.";
      return;
    }
    installButton.disabled = true;
    installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    installStatus.textContent = choice.outcome === "accepted"
      ? "تم قبول طلب تثبيت GAMGAM Play من المتصفح."
      : "لم يتم تثبيت المتجر. يمكنك المحاولة مرة أخرى من قائمة المتصفح.";
    installPrompt = null;
    installButton.hidden = true;
    installButton.disabled = false;
  });

  window.addEventListener("appinstalled", () => {
    installStatus.textContent = "أصبح GAMGAM Play مثبتًا على جهازك.";
    installButton.hidden = true;
  });
})();
