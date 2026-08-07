import assert from "node:assert/strict";
import test from "node:test";

import { buildChatSelectionDraft, chatThreadRanges, resolveChatAnchorRange } from "../src/chatThreads.ts";

test("chat selections trim whitespace and preserve message-relative context", () => {
  const text = "Public-key cryptography grew from ECC and RSA research.";
  const draft = buildChatSelectionDraft({
    messageId: "chat_1",
    messageAuthor: "agent",
    text,
    start: 33,
    end: 38
  });

  assert.ok(draft);
  assert.equal(draft.exact, "ECC");
  assert.equal(draft.messageId, "chat_1");
  assert.equal(text.slice(draft.start, draft.end), "ECC");
  assert.match(draft.prefix, /from $/);
  assert.match(draft.suffix, /^ and RSA/);
});

test("chat anchors reattach when an immutable message gains a prefix", () => {
  const draft = buildChatSelectionDraft({
    messageId: "chat_1",
    messageAuthor: "agent",
    text: "A short history of ECC and RSA.",
    start: 19,
    end: 22
  });
  assert.ok(draft);

  const changed = "Answer: A short history of ECC and RSA.";
  const range = resolveChatAnchorRange(changed, draft);
  assert.deepEqual(range, { start: 27, end: 30 });
});

test("chat thread ranges include only anchors for the selected message", () => {
  const text = "ECC differs from RSA.";
  const anchor = buildChatSelectionDraft({
    messageId: "chat_1",
    messageAuthor: "agent",
    text,
    start: 0,
    end: 3
  });
  assert.ok(anchor);

  const thread = {
    id: "thread_1",
    status: "open",
    anchor,
    messages: [],
    suggestions: [],
    createdAt: "",
    updatedAt: ""
  };
  assert.deepEqual(chatThreadRanges("chat_1", text, [thread]).map((range) => range.thread.id), ["thread_1"]);
  assert.deepEqual(chatThreadRanges("chat_2", text, [thread]), []);
});
