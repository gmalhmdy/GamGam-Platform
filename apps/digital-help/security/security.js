"use strict";
(() => {
  const checks = Array.from(document.querySelectorAll("[data-check]"));
  const count = document.getElementById("progress-count");
  const bar = document.getElementById("progress-bar");
  const fill = document.getElementById("progress-fill");
  const message = document.getElementById("progress-message");
  const reset = document.getElementById("reset-checklist");
  if (!checks.length || !count || !bar || !fill || !message || !reset) return;

  function updateProgress() {
    const completed = checks.filter((item) => item.checked).length;
    count.textContent = completed + " من " + checks.length;
    bar.setAttribute("aria-valuemax", String(checks.length));
    bar.setAttribute("aria-valuenow", String(completed));
    fill.style.width = ((completed / checks.length) * 100) + "%";
    message.textContent = completed === checks.length
      ? "أكملت مراجعة البنود الثمانية. هذا لا يعني أن الجهاز خالٍ من الفيروسات."
      : completed === 0
        ? "ابدأ بمراجعة البنود التي تنطبق على جهازك."
        : "راجعت " + completed + " من " + checks.length + " بنود. أكمل ما تبقى عند الإمكان.";
  }

  checks.forEach((item) => item.addEventListener("change", updateProgress));
  reset.addEventListener("click", () => {
    checks.forEach((item) => { item.checked = false; });
    updateProgress();
  });
  updateProgress();
})();