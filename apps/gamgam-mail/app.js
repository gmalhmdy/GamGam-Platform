import {
  createDemoState, listDemoMessages, saveDemoDraft, simulateDemoSend, moveDemoMessage
} from "./mail-demo-model.mjs";

const state = createDemoState();
const labels = {
  inbox: "الوارد", sent: "المرسلة", drafts: "المسودات",
  spam: "الرسائل المزعجة", trash: "المحذوفات"
};
const icons = { inbox: "↙", sent: "↗", drafts: "▤", spam: "⚑", trash: "⌫" };
const $ = (selector) => document.querySelector(selector);
const list = $("#message-list");
const detail = $("#message-detail");
const status = $("#mail-status");
const search = $("#mail-search");
const composeDialog = $("#compose-dialog");
let editingDraftId = null;

function escapeText(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

function formatDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" :
    new Intl.DateTimeFormat("ar-EG", { dateStyle: "medium", timeStyle: "short" }).format(date);
}

function setStatus(message) {
  status.textContent = message;
}

function currentMessages() {
  return listDemoMessages(state);
}

function renderFolders() {
  document.querySelectorAll("[data-folder]").forEach((button) => {
    const folder = button.dataset.folder;
    button.classList.toggle("is-active", folder === state.activeFolder);
    button.setAttribute("aria-current", folder === state.activeFolder ? "page" : "false");
    const count = state.messages.filter((message) => message.folder === folder && message.unread).length;
    const countNode = button.querySelector("[data-count]");
    if (countNode) countNode.textContent = count ? String(count) : "";
  });
}

function renderList() {
  const messages = currentMessages();
  $("#folder-title").textContent = labels[state.activeFolder];
  $("#message-count").textContent = `${messages.length} رسالة`;
  list.replaceChildren();
  if (!messages.length) {
    const empty = document.createElement("p");
    empty.className = "empty-state";
    empty.textContent = "لا توجد رسائل مطابقة هنا.";
    list.append(empty);
  }
  for (const message of messages) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "message-row" + (message.id === state.selectedId ? " is-selected" : "");
    button.setAttribute("aria-pressed", String(message.id === state.selectedId));
    button.innerHTML = `
      <span class="message-avatar" aria-hidden="true">${escapeText((message.fromName || message.from).slice(0, 1))}</span>
      <span class="message-row-copy">
        <strong>${escapeText(message.fromName || message.from)}</strong>
        <span class="message-subject">${escapeText(message.subject || "(بدون موضوع)")}</span>
        <small>${escapeText(message.body.slice(0, 78))}</small>
      </span>
      <time>${escapeText(formatDate(message.date))}</time>
      ${message.unread ? '<i class="unread-dot" aria-label="غير مقروءة"></i>' : ""}
    `;
    button.addEventListener("click", () => {
      state.selectedId = message.id;
      message.unread = false;
      render();
    });
    list.append(button);
  }
}

function renderDetail() {
  const message = state.messages.find((item) => item.id === state.selectedId && item.folder === state.activeFolder);
  if (!message) {
    detail.innerHTML = '<div class="detail-empty"><span>✉</span><h2>اختر رسالة لقراءتها</h2><p>محتوى المعاينة اصطناعي ولا يتصل ببريد حقيقي.</p></div>';
    return;
  }
  const sender = message.fromName ? `${message.fromName} · ${message.from}` : message.from;
  detail.innerHTML = `
    <div class="detail-toolbar">
      ${message.folder === "drafts" ? '<button type="button" data-action="edit">تعديل المسودة</button>' : '<button type="button" data-action="reply">رد تجريبي</button><button type="button" data-action="forward">تحويل تجريبي</button>'}
      <button type="button" data-action="trash">حذف</button>
      <button type="button" data-action="spam">إبلاغ كرسالة مزعجة</button>
    </div>
    <article class="message-content">
      <p class="eyebrow">${escapeText(labels[message.folder])}</p>
      <h2>${escapeText(message.subject || "(بدون موضوع)")}</h2>
      <div class="sender-line"><span class="message-avatar">${escapeText((message.fromName || message.from).slice(0, 1))}</span><div><strong>${escapeText(sender)}</strong><small>إلى: ${escapeText(message.to.join("، "))}</small></div></div>
      <time class="message-date">${escapeText(formatDate(message.date))}</time>
      <p class="message-body">${escapeText(message.body).replace(/\n/g, "<br>")}</p>
      ${message.attachments.length ? '<p class="attachment-note">مرفقات تجريبية</p>' : ""}
      ${message.delivery === "simulated_not_delivered" ? '<p class="simulation-note">محاكاة محلية — لم يتم الإرسال.</p>' : ""}
    </article>`;
  detail.querySelectorAll("[data-action]").forEach((button) => button.addEventListener("click", () => {
    const action = button.dataset.action;
    if (action === "edit") {
      openCompose({ id: message.id, to: message.to.join(", "), subject: message.subject, body: message.body });
      return;
    }
    if (action === "trash" || action === "spam") {
      moveDemoMessage(state, message.id, action === "trash" ? "trash" : "spam");
      setStatus(action === "trash" ? "نُقلت الرسالة إلى المحذوفات التجريبية." : "نُقلت الرسالة إلى الرسائل المزعجة التجريبية.");
      render();
      return;
    }
    openCompose(action === "reply" ? {
      to: message.from,
      subject: /^re:/i.test(message.subject) ? message.subject : `Re: ${message.subject}`,
      body: ""
    } : {
      to: "",
      subject: `Fwd: ${message.subject}`,
      body: `\n\n--- رسالة محوّلة تجريبية ---\n${message.body}`
    });
  }));
}

function render() {
  renderFolders();
  renderList();
  renderDetail();
  $("#mailbox-address").textContent = state.mailbox.address;
}

function openCompose(values = {}) {
  editingDraftId = values.id || null;
  $("#compose-to").value = values.to || "";
  $("#compose-subject").value = values.subject || "";
  $("#compose-body").value = values.body || "";
  $("#compose-title").textContent = editingDraftId ? "تعديل المسودة" : "رسالة جديدة";
  composeDialog.showModal();
  $("#compose-to").focus();
}

function readCompose() {
  return {
    id: editingDraftId,
    to: $("#compose-to").value,
    subject: $("#compose-subject").value,
    body: $("#compose-body").value
  };
}

document.querySelectorAll("[data-folder]").forEach((button) => {
  button.addEventListener("click", () => {
    state.activeFolder = button.dataset.folder;
    state.selectedId = listDemoMessages(state)[0]?.id || null;
    render();
  });
});

$("#compose-open").addEventListener("click", () => openCompose());
$("#compose-close").addEventListener("click", () => composeDialog.close());
$("#compose-cancel").addEventListener("click", () => composeDialog.close());
$("#compose-save").addEventListener("click", () => {
  const result = saveDemoDraft(state, readCompose());
  if (!result.ok) {
    setStatus("راجع عنوان المستلم والموضوع ومحتوى المسودة.");
    return;
  }
  composeDialog.close();
  setStatus("حُفظت المسودة محليًا داخل المعاينة فقط.");
  render();
});
$("#compose-send").addEventListener("click", () => {
  const result = simulateDemoSend(state, readCompose());
  if (!result.ok) {
    setStatus("راجع عنوان المستلم والموضوع ومحتوى الرسالة.");
    return;
  }
  composeDialog.close();
  setStatus(result.notice);
  render();
});
$("#mail-search").addEventListener("input", (event) => {
  state.query = event.target.value;
  state.selectedId = listDemoMessages(state)[0]?.id || null;
  render();
});
$("#attachment-picker").addEventListener("change", (event) => {
  event.target.value = "";
  setStatus("رفع المرفقات غير متاح في المعاينة؛ لم يتم رفع أي ملف.");
});
$("#sign-in-link").addEventListener("click", (event) => {
  event.preventDefault();
  setStatus("تسجيل الدخول المركزي غير متاح بعد؛ لن نطلب منك كلمة مرور في هذه المعاينة.");
});
render();
