import test from "node:test";
import assert from "node:assert/strict";
import { createFakeMailAdapter } from "../../apps/gamgam-mail/server/fake-mail-adapter.mjs";

const alex = { actorSubject: "user_demo_alex_0001" };
const sara = { actorSubject: "user_demo_sara_0002" };
const alexMailbox = "mbx_demo_alex";
const saraMailbox = "mbx_demo_sara";
const sampleMessage = {
  to: ["friend@example.test"],
  subject: "رسالة تجريبية",
  body: "محتوى اصطناعي للاختبار.",
  attachments: []
};

test("fake adapter declares itself test-only and never claims real delivery", async () => {
  const adapter = createFakeMailAdapter();
  const result = await adapter.getCapabilities();
  assert.equal(result.ok, true);
  assert.equal(result.data.testOnly, true);
  assert.equal(result.data.realDelivery, false);
  assert.equal(result.data.persistentStorage, false);
  assert.deepEqual(result.data.protocols, []);
});

test("domain verification is read-only and never claims DNS was checked", async () => {
  const adapter = createFakeMailAdapter();
  const result = await adapter.verifyDomain("gamgam.com");
  assert.equal(result.ok, true);
  assert.equal(result.data.verified, false);
  assert.equal(result.data.readOnly, true);
  assert.equal(result.data.checked, false);
});

test("mailbox status is visible only to its owner", async () => {
  const adapter = createFakeMailAdapter();
  const own = await adapter.getMailboxStatus(alexMailbox, alex);
  const other = await adapter.getMailboxStatus(alexMailbox, sara);
  assert.equal(own.ok, true);
  assert.equal(own.data.realProviderConnected, false);
  assert.deepEqual(other, {
    ok: false,
    error: { code: "NOT_FOUND", message: "Mailbox is unavailable.", retryable: false }
  });
});

test("message listing is paginated, bounded, and returns metadata only", async () => {
  const adapter = createFakeMailAdapter();
  const first = await adapter.listMessages(alexMailbox, { pageSize: 1 }, alex);
  assert.equal(first.ok, true);
  assert.equal(first.data.items.length, 1);
  assert.equal(first.data.pageSize, 1);
  assert.equal(first.data.nextCursor, 1);
  assert.equal("body" in first.data.items[0], false);

  const second = await adapter.listMessages(alexMailbox, {
    pageSize: 1000, cursor: first.data.nextCursor
  }, alex);
  assert.equal(second.ok, true);
  assert.equal(second.data.pageSize, 50);
  assert.equal(second.data.items.length, 1);
  assert.equal(second.data.nextCursor, null);
});

test("search filters metadata and invalid pagination fails safely", async () => {
  const adapter = createFakeMailAdapter();
  const found = await adapter.listMessages(alexMailbox, { search: "ترحيب" }, alex);
  assert.equal(found.ok, true);
  assert.equal(found.data.items.length, 1);
  assert.equal((await adapter.listMessages(alexMailbox, { cursor: -1 }, alex)).error.code, "INVALID_CURSOR");
  assert.equal((await adapter.listMessages(alexMailbox, { pageSize: 0 }, alex)).error.code, "INVALID_PAGINATION");
  assert.equal((await adapter.listMessages(alexMailbox, { folder: "private" }, alex)).error.code, "INVALID_FOLDER");
});

test("mailbox A cannot read mailbox B messages or metadata", async () => {
  const adapter = createFakeMailAdapter();
  const readOtherMailbox = await adapter.getMessage(alexMailbox, "msg_demo_003", alex);
  const listOtherMailbox = await adapter.listMessages(saraMailbox, {}, alex);
  assert.equal(readOtherMailbox.ok, false);
  assert.equal(readOtherMailbox.error.code, "NOT_FOUND");
  assert.equal(listOtherMailbox.ok, false);
  assert.equal(listOtherMailbox.error.code, "NOT_FOUND");
});

test("send requires owner authorization and explicit confirmation", async () => {
  const adapter = createFakeMailAdapter();
  const missingConfirmation = await adapter.sendMessage(alexMailbox, sampleMessage, alex);
  assert.equal(missingConfirmation.error.code, "CONFIRMATION_REQUIRED");

  const wrongOwner = await adapter.sendMessage(alexMailbox, sampleMessage, {
    ...sara, confirmed: true
  });
  assert.equal(wrongOwner.error.code, "NOT_FOUND");
});

test("fake send records a local simulated item and never reports delivery", async () => {
  const adapter = createFakeMailAdapter();
  const sent = await adapter.sendMessage(alexMailbox, sampleMessage, {
    ...alex, confirmed: true
  });
  assert.equal(sent.ok, true);
  assert.equal(sent.data.delivery, "simulated_not_delivered");
  assert.match(sent.data.note, /No email was sent/);
  const listed = await adapter.listMessages(alexMailbox, { folder: "sent" }, alex);
  assert.equal(listed.data.items.length, 1);
});

test("attachment count, metadata, and aggregate byte limits are enforced", async () => {
  const adapter = createFakeMailAdapter({ maxAttachmentBytes: 1024 });
  const tooLarge = await adapter.createDraft(alexMailbox, {
    ...sampleMessage,
    attachments: [{ filename: "large.bin", contentType: "application/octet-stream", sizeBytes: 1025 }]
  }, alex);
  assert.equal(tooLarge.error.code, "ATTACHMENT_TOO_LARGE");

  const tooMany = await adapter.createDraft(alexMailbox, {
    ...sampleMessage,
    attachments: Array.from({ length: 6 }, (_, index) => ({
      filename: `file-${index}.txt`, contentType: "text/plain", sizeBytes: 1
    }))
  }, alex);
  assert.equal(tooMany.error.code, "ATTACHMENT_LIMIT");
});

test("draft lifecycle supports update, reply, forward, move, and trash", async () => {
  const adapter = createFakeMailAdapter();
  const draft = await adapter.createDraft(alexMailbox, sampleMessage, alex);
  assert.equal(draft.ok, true);
  const draftId = draft.data.message.id;

  const updated = await adapter.updateDraft(alexMailbox, draftId, {
    ...sampleMessage, subject: "تم تعديل المسودة"
  }, alex);
  assert.equal(updated.ok, true);
  assert.equal(updated.data.message.subject, "تم تعديل المسودة");

  const reply = await adapter.reply(alexMailbox, "msg_demo_001", "رد تجريبي", alex);
  assert.equal(reply.ok, true);
  const forward = await adapter.forward(alexMailbox, "msg_demo_001", ["friend@example.test"], "", alex);
  assert.equal(forward.ok, true);

  assert.equal((await adapter.moveMessage(alexMailbox, draftId, "spam", alex)).ok, true);
  assert.equal((await adapter.deleteMessage(alexMailbox, "msg_demo_001", alex)).data.folder, "trash");
});

test("rate limits and transient provider failures are normalized", async () => {
  let clock = 1_800_000_000_000;
  const adapter = createFakeMailAdapter({ now: () => clock });
  for (let index = 0; index < 5; index += 1) {
    const result = await adapter.sendMessage(alexMailbox, {
      ...sampleMessage, subject: `رسالة ${index}`
    }, { ...alex, confirmed: true });
    assert.equal(result.ok, true);
  }
  const limited = await adapter.sendMessage(alexMailbox, sampleMessage, {
    ...alex, confirmed: true
  });
  assert.equal(limited.error.code, "RATE_LIMITED");
  assert.equal(limited.error.retryable, true);

  clock += 60_001;
  assert.equal((await adapter.sendMessage(alexMailbox, sampleMessage, {
    ...alex, confirmed: true
  })).ok, true);

  const unavailable = createFakeMailAdapter({ failureMode: "listMessages" });
  const failed = await unavailable.listMessages(alexMailbox, {}, alex);
  assert.equal(failed.error.code, "PROVIDER_UNAVAILABLE");
  assert.equal(failed.error.retryable, true);
});

test("mailbox export is explicitly synthetic and owner-scoped", async () => {
  const adapter = createFakeMailAdapter();
  const exported = await adapter.exportMailbox(alexMailbox, alex);
  assert.equal(exported.ok, true);
  assert.equal(exported.data.format, "mbox");
  assert.equal(exported.data.syntheticOnly, true);
  assert.equal(exported.data.messageCount, 2);
  assert.match(exported.data.content, /رسالة ترحيب تجريبية/);
  assert.equal((await adapter.exportMailbox(alexMailbox, sara)).error.code, "NOT_FOUND");
});

test("adapter results do not expose provider credentials or message bodies in list results", async () => {
  const adapter = createFakeMailAdapter();
  const listed = await adapter.listMessages(alexMailbox, {}, alex);
  const serialized = JSON.stringify(listed);
  assert.equal(serialized.includes("password"), false);
  assert.equal(serialized.includes("access_token"), false);
  assert.equal(serialized.includes("محتوى اصطناعي"), false);
});
