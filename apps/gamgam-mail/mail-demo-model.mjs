export const DEMO_MAILBOX = Object.freeze({
  id: "demo-mailbox",
  address: "demo@gamgam.test",
  ownerLabel: "حساب تجريبي",
  status: "demo-only"
});

const seedMessages = [
  {
    id: "demo-001", folder: "inbox", from: "welcome@example.test",
    fromName: "فريق GAMGAM التجريبي", to: [DEMO_MAILBOX.address],
    subject: "مرحبًا بك في معاينة GAMGAM Mail",
    body: "هذه رسالة اصطناعية لعرض شكل صندوق البريد. لا يوجد حساب بريد حقيقي متصل بهذه المعاينة.",
    date: "2026-12-24T07:00:00.000Z", unread: true, attachments: []
  },
  {
    id: "demo-002", folder: "inbox", from: "updates@example.test",
    fromName: "تحديثات تجريبية", to: [DEMO_MAILBOX.address],
    subject: "كيف سيعمل بريدك داخل GAMGAM؟",
    body: "سيجمع البريد الوارد والمرسل والمسودات والبحث والمرفقات في واجهة عربية واحدة بعد اكتمال ربط الهوية ومزود البريد.",
    date: "2026-12-23T14:30:00.000Z", unread: false, attachments: []
  },
  {
    id: "demo-003", folder: "sent", from: DEMO_MAILBOX.address,
    fromName: "حساب تجريبي", to: ["team@example.test"],
    subject: "رسالة مرسلة تجريبية",
    body: "هذه عينة محلية لا تمثل إرسالًا فعليًا.",
    date: "2026-12-22T10:15:00.000Z", unread: false, attachments: []
  },
  {
    id: "demo-004", folder: "drafts", from: DEMO_MAILBOX.address,
    fromName: "حساب تجريبي", to: ["friend@example.test"],
    subject: "مسودة غير مكتملة",
    body: "يمكنك استكمال صياغة الرسالة في وضع المعاينة.",
    date: "2026-12-21T09:00:00.000Z", unread: false, attachments: []
  }
];

export function createDemoState() {
  return {
    mailbox: { ...DEMO_MAILBOX },
    activeFolder: "inbox",
    selectedId: "demo-001",
    query: "",
    messages: seedMessages.map((message) => ({ ...message, to: [...message.to], attachments: [...message.attachments] }))
  };
}

export function listDemoMessages(state, folder = state.activeFolder, query = state.query) {
  const normalized = String(query || "").trim().toLocaleLowerCase();
  return state.messages
    .filter((message) => message.folder === folder)
    .filter((message) => !normalized || [
      message.from, message.fromName, message.subject, message.body, ...message.to
    ].some((value) => String(value).toLocaleLowerCase().includes(normalized)))
    .sort((a, b) => b.date.localeCompare(a.date));
}

export function validateDemoDraft(input) {
  if (!input || typeof input !== "object") return { ok: false, code: "INVALID_INPUT" };
  const recipients = String(input.to || "").split(",").map((value) => value.trim()).filter(Boolean);
  if (!recipients.length || recipients.length > 20 ||
      !recipients.every((value) => /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(value))) {
    return { ok: false, code: "INVALID_RECIPIENTS" };
  }
  if (typeof input.subject !== "string" || input.subject.length > 998) {
    return { ok: false, code: "INVALID_SUBJECT" };
  }
  if (typeof input.body !== "string" || input.body.length > 100000) {
    return { ok: false, code: "INVALID_BODY" };
  }
  return { ok: true, value: { to: recipients, subject: input.subject, body: input.body } };
}

export function saveDemoDraft(state, input, now = () => new Date().toISOString()) {
  const validated = validateDemoDraft(input);
  if (!validated.ok) return validated;
  const id = input.id || `demo-draft-${state.messages.length + 1}`;
  const existing = state.messages.find((message) => message.id === id && message.folder === "drafts");
  const draft = {
    id, folder: "drafts", from: state.mailbox.address, fromName: "حساب تجريبي",
    ...validated.value, date: now(), unread: false, attachments: []
  };
  if (existing) Object.assign(existing, draft);
  else state.messages.push(draft);
  state.activeFolder = "drafts";
  state.selectedId = id;
  return { ok: true, message: draft };
}

export function simulateDemoSend(state, input, now = () => new Date().toISOString()) {
  const validated = validateDemoDraft(input);
  if (!validated.ok) return validated;
  const message = {
    id: `demo-sent-${state.messages.length + 1}`,
    folder: "sent",
    from: state.mailbox.address,
    fromName: "حساب تجريبي",
    ...validated.value,
    date: now(),
    unread: false,
    attachments: [],
    delivery: "simulated-not-delivered"
  };
  state.messages.push(message);
  state.activeFolder = "sent";
  state.selectedId = message.id;
  return {
    ok: true,
    message,
    delivery: "simulated-not-delivered",
    notice: "لم يتم إرسال أي بريد حقيقي. هذه عملية محاكاة محلية فقط."
  };
}

export function moveDemoMessage(state, messageId, folder) {
  const allowed = new Set(["inbox", "sent", "drafts", "spam", "trash"]);
  if (!allowed.has(folder)) return { ok: false, code: "INVALID_FOLDER" };
  const message = state.messages.find((item) => item.id === messageId);
  if (!message) return { ok: false, code: "NOT_FOUND" };
  message.folder = folder;
  state.activeFolder = folder;
  state.selectedId = messageId;
  return { ok: true, message };
}
