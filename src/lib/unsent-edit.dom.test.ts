// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { composeMessage, type Attachment } from "./composer-attachments";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const photo: Attachment = { kind: "image", id: "photo", path: "uploads/beach.jpg", name: "beach.jpg", size: 900, mime: "image/jpeg" };
const report: Attachment = { kind: "file", id: "report", path: "uploads/report.pdf", name: "report.pdf", size: 400 };
const draftId = "bot:b:t";

beforeEach(() => { localStorage.clear(); vi.resetModules(); });

describe("Edit on a message the outbox gave back", () => {
  it.each(["look at this", ""])("keeps its photo and its file with the words %j", async (words) => {
    const drafts = await import("./drafts");
    const { handBackSend } = await import("../state/outbox-queue");
    handBackSend({ kind: "bot", ownerId: "b", threadId: "t", sendId: "s", text: composeMessage(words, [photo, report]), at: 1 });
    expect(drafts.editFailedComposerSend(draftId, drafts.failedComposerSends(draftId)[0]!)).toBe(words);
    expect(drafts.getDraftAttachments(localStorage, draftId)).toEqual([
      expect.objectContaining({ kind: "image", path: photo.path, name: photo.name, mime: "image/jpeg" }),
      expect.objectContaining({ kind: "file", path: report.path, name: report.name }),
    ]);
  });
});

it("keeps what an unsent message pointed at through a restart, and drops a damaged reference", async () => {
  const refs = [
    { kind: "document" as const, id: "plan", label: "Plan" },
    { kind: "thread" as const, threadId: "other", label: "Launch" },
    { kind: "file" as const, path: "/work/notes.md", label: "notes.md" },
  ];
  (await import("./drafts")).rememberFailedComposerSend(draftId, { sendId: "s", text: "see @Plan", requestText: "see @Plan", threadId: "t", refs: [...refs, { kind: "document", label: "Broken" } as never] });
  vi.resetModules();
  expect((await import("./drafts")).failedComposerSends(draftId)[0]!.refs).toEqual(refs);
});

describe("Edit on an unsent reply", () => {
  const messages = [{ id: "first" }, { id: "second" }];

  async function chat() {
    const drafts = await import("./drafts");
    let reply!: ReturnType<typeof drafts.useReplyDraft<{ id: string }>>;
    const Chat = () => { reply = drafts.useReplyDraft("t", draftId, messages); return null; };
    const root = createRoot(document.createElement("div"));
    await act(async () => root.render(createElement(Chat)));
    const edit = () => act(async () => {
      const failed = drafts.rememberFailedComposerSend(draftId, { sendId: "s", text: "yes", requestText: "yes", threadId: "t", replyToId: "first" });
      drafts.editFailedComposerSend(draftId, failed);
    });
    return { drafts, edit, reply: () => reply };
  }

  it("shows the message it answers again", async () => {
    const { edit, reply } = await chat();
    expect(reply().replyTo).toBeNull();
    await edit();
    expect(reply().replyTo?.id).toBe("first");
  });

  it("keeps the reply chosen since when the composer already holds words", async () => {
    const { drafts, edit, reply } = await chat();
    drafts.setDraft(localStorage, draftId, "typed since");
    await act(async () => reply().selectReply(messages[1]!));
    await edit();
    expect(reply().replyTo?.id).toBe("second");
  });
});
