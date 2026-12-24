import test from "node:test";
import assert from "node:assert/strict";
import {
  createDemoState, listDemoMessages, validateDemoDraft, saveDemoDraft,
  simulateDemoSend, moveDemoMessage, DEMO_MAILBOX
} from "../../apps/gamgam-mail/mail-demo-model.mjs";

test("demo state is synthetic and isolated from a real account", () => {
  const state = createDemoState();
  assert.equal(state.mailbox.address, "demo@gamgam.test");
  assert.equal(state.mailbox.status, "demo-only");
  assert.equal(state.messages.every((message) => message.id.startsWith("demo-")), true);
});

test("folder listing and search are scoped to selected folder", () => {
  const state = createDemoState();
  assert.equal(listDemoMessages(state, "inbox").length, 2);
  assert.equal(listDemoMessages(state, "sent").length, 1);
  assert.equal(listDemoMessages(state, "inbox", "GAMGAM").length, 1);
  assert.equal(listDemoMessages(state, "inbox", "not found").length, 0);
});

test("draft validation rejects invalid recipient and accepts comma-separated recipients", () => {
  assert.equal(validateDemoDraft({ to: "bad", subject: "x", body: "y" }).code, "INVALID_RECIPIENTS");
  assert.equal(validateDemoDraft({ to: "bad address@example.test", subject: "x", body: "y" }).code, "INVALID_RECIPIENTS");
  const result = validateDemoDraft({ to: "one@example.test, two@example.test", subject: "Hi", body: "Hello" });
  assert.equal(result.ok, true);
  assert.deepEqual(result.value.to, ["one@example.test", "two@example.test"]);
});

test("saving a draft only changes local demo state", () => {
  const state = createDemoState();
  const result = saveDemoDraft(state, { to: "friend@example.test", subject: "Draft", body: "Body" }, () => "2026-12-24T00:00:00.000Z");
  assert.equal(result.ok, true);
  assert.equal(state.activeFolder, "drafts");
  assert.equal(state.messages.find((message) => message.id === result.message.id).folder, "drafts");
});

test("simulated send never claims or performs real delivery", () => {
  const state = createDemoState();
  const result = simulateDemoSend(state, { to: "friend@example.test", subject: "Test", body: "Body" }, () => "2026-12-24T00:00:00.000Z");
  assert.equal(result.ok, true);
  assert.equal(result.delivery, "simulated_not_delivered");
  assert.match(result.notice, /لم يتم إرسال أي بريد حقيقي/);
  assert.equal(state.messages.find((message) => message.id === result.message.id).folder, "sent");
});

test("move operation only accepts supported folders", () => {
  const state = createDemoState();
  assert.equal(moveDemoMessage(state, "demo-001", "trash").ok, true);
  assert.equal(moveDemoMessage(state, "demo-001", "external").code, "INVALID_FOLDER");
  assert.equal(moveDemoMessage(state, "missing", "trash").code, "NOT_FOUND");
  assert.equal(DEMO_MAILBOX.status, "demo-only");
});
