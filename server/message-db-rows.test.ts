import { DatabaseSync } from "node:sqlite";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AUTO_APPROVAL_REASONS, autoApprovalChip, isAutoApprovalChip } from "../shared/auto-approval.ts";
import { threadPreviewRows } from "./message-db-rows.ts";
import type { Message } from "./store.ts";

const databases: DatabaseSync[] = [];
afterEach(() => { vi.restoreAllMocks(); for (const database of databases.splice(0)) database.close(); });

function fixture(messages: Array<Partial<Message> & { id: string }>, activeLeafId = messages.at(-1)?.id ?? null) {
  const database = new DatabaseSync(":memory:");
  databases.push(database);
  database.exec("CREATE TABLE messages(thread_id TEXT, id TEXT, role TEXT, kind TEXT, json TEXT, PRIMARY KEY(thread_id, id)); CREATE TABLE thread_state(thread_id TEXT PRIMARY KEY, active_leaf_id TEXT)");
  const insert = database.prepare("INSERT INTO messages VALUES (?, ?, ?, ?, ?)");
  for (const [index, fields] of messages.entries()) {
    const message = { role: "bot", kind: "text", at: index, parentId: index ? messages[index - 1]!.id : null, ...fields };
    insert.run("thread", message.id, message.role, message.kind, JSON.stringify(message));
  }
  database.prepare("INSERT INTO thread_state VALUES (?, ?)").run("thread", activeLeafId);
  for (let index = 0; index < 30; index += 1) insert.run("other", `other-${index}`, "bot", "text", JSON.stringify({ id: `other-${index}`, role: "bot", kind: "text", at: index, parentId: index ? `other-${index - 1}` : null }));
  return (limit = 200) => threadPreviewRows(database, "thread", limit);
}

describe("bounded sidebar database rows", () => {
  it("skips trailing screen frames and receipts without parsing their large payloads", () => {
    const preview = fixture([
      { id: "person", role: "user", text: "Draw a map" }, { id: "reply", text: "The map is ready." },
      ...Array.from({ length: 80 }, (_, index) => ({ id: `frame-${index}`, kind: "screen" as const, png: "x".repeat(20_000) })),
      { id: "receipt", kind: "digest", text: "receipt" },
    ]);
    const parse = vi.spyOn(JSON, "parse");
    expect(preview().map((message) => message.id)).toEqual(["person", "reply"]);
    expect(parse).toHaveBeenCalledTimes(3);
  });

  it("skips a trailing auto-approval chip of every reason, the same chips the sidebar skips", () => {
    for (const reason of AUTO_APPROVAL_REASONS) {
      const chip = `${autoApprovalChip("Bash", reason)}: ls -la`;
      expect(isAutoApprovalChip(chip), reason).toBe(true);
      const preview = fixture([
        { id: "person", role: "user", text: "List the files" }, { id: "reply", text: "Here they are." },
        { id: "chip", kind: "activity", tool: { name: chip, ok: true } },
      ]);
      expect(preview().map((message) => message.id), reason).toEqual(["person", "reply"]);
    }
    const step = fixture([
      { id: "person", role: "user", text: "List the files" }, { id: "reply", text: "Here they are." },
      { id: "step", kind: "activity", tool: { name: "Read", ok: true } },
    ]);
    expect(step().map((message) => message.id)).toContain("step");
    expect(isAutoApprovalChip("Read")).toBe(false);
  });

  it("keeps the newest open question, bot quote and user barrier in at most four rows", () => {
    const preview = fixture([
      { id: "person", role: "user", text: "Plan my trip" },
      { id: "question", kind: "options", card: { title: "Question", subtitle: "Which folder?", options: [], requestId: "request" } as Message["card"] },
      { id: "reply", text: "The plan is ready." },
      { id: "closed", kind: "options", card: { title: "Old question", subtitle: "Already answered", options: [], requestId: "closed", answered: "yes" } as Message["card"] },
      { id: "step", kind: "activity", tool: { name: "Read", ok: true } },
    ]);
    expect(preview().map((message) => message.id)).toEqual(["person", "question", "closed", "step"]);
    expect(preview()).toHaveLength(4);
  });

  it("does not quote an older reply or another branch after a newer user message", () => {
    const preview = fixture([
      { id: "old", text: "Older reply" }, { id: "person", role: "user", text: "Do another thing" },
      { id: "step", kind: "activity", tool: { name: "Read", ok: true } },
      { id: "other", text: "An unrelated branch", parentId: "old" },
    ], "step");
    expect(preview().map((message) => message.id)).toEqual(["person", "step"]);
  });

  it("infers legacy parent links and never reads beyond the requested page", () => {
    const preview = fixture([
      { id: "old", text: "Older text", parentId: undefined },
      { id: "reply", text: "Newest text", parentId: undefined },
      { id: "screen", kind: "screen", parentId: undefined },
      { id: "receipt", kind: "digest", parentId: undefined },
    ]);
    expect(preview().map((message) => message.id)).toEqual(["reply"]);
    expect(preview(2)).toEqual([]);
    expect(preview(0)).toEqual([]);
  });
});

describe("preview picks across card, skipped and branched rows", () => {
  const ids = (preview: Message[]) => preview.map((message) => message.id);
  const closing: Array<Partial<Message> & { id: string }> = [{ id: "reply", text: "Done." }, { id: "step", kind: "activity", tool: { name: "Read", ok: true } }];
  const option = (fields: object) => ({ title: "Question", subtitle: "Which one?", options: [], requestId: "request", ...fields }) as Message["card"];

  it.each([
    ["an open question", { id: "wait", kind: "options", card: option({}) }, true],
    ["an answered question", { id: "wait", kind: "options", card: option({ answered: "yes" }) }, false],
    ["a dismissed question", { id: "wait", kind: "options", card: option({ dismissed: true }) }, false],
    ["an expired question", { id: "wait", kind: "options", card: option({ expired: true }) }, false],
    ["a password nobody gave yet", { id: "wait", kind: "secret", secret: { label: "API key" } as Message["secret"] }, true],
    ["a password that was given", { id: "wait", kind: "secret", secret: { label: "API key", provided: true } as Message["secret"] }, false],
    ["a sign-in still open", { id: "wait", kind: "signin", signIn: { site: "example.com" } as Message["signIn"] }, true],
    ["a sign-in that is done", { id: "wait", kind: "signin", signIn: { site: "example.com", done: true } as Message["signIn"] }, false],
    ["a connection offer still open", { id: "wait", kind: "connector", connector: { label: "Calendar", resumeKey: "connect-1" } as Message["connector"] }, true],
    ["a connection that was made", { id: "wait", kind: "connector", connector: { label: "Calendar", resumeKey: "connect-1", status: "connected" } as Message["connector"] }, false],
  ] as Array<[string, Partial<Message> & { id: string }, boolean]>)("keeps %s only while the person is still waited on", (_name, row, waiting) => {
    const preview = fixture([{ id: "person", role: "user", text: "Go" }, row, ...closing]);
    expect(ids(preview())).toEqual(waiting ? ["person", "wait", "reply", "step"] : ["person", "reply", "step"]);
  });

  it("keeps only the newest of several open waits", () => {
    const preview = fixture([
      { id: "person", role: "user", text: "Go" }, { id: "question", kind: "options", card: option({}) },
      { id: "password", kind: "secret", secret: { label: "API key" } as Message["secret"] }, ...closing,
    ]);
    expect(ids(preview())).toEqual(["person", "password", "reply", "step"]);
  });

  it("skips screen, digest, compaction and call rows and every auto-approval chip, whatever follows them", () => {
    const preview = fixture([
      { id: "person", role: "user", text: "Go" }, { id: "reply", text: "Done." },
      { id: "screen", kind: "screen" }, { id: "digest", kind: "digest" }, { id: "compaction", kind: "compaction" }, { id: "call", kind: "call" },
      ...AUTO_APPROVAL_REASONS.map((reason) => ({ id: `chip-${reason}`, kind: "activity" as const, tool: { name: `${autoApprovalChip("Bash", reason)}: ls`, ok: true } })),
    ]);
    expect(ids(preview())).toEqual(["person", "reply"]);
  });

  it("follows the branch the leaf is on, not the newest rows", () => {
    const rows: Array<Partial<Message> & { id: string }> = [
      { id: "person", role: "user", text: "Go", parentId: null },
      { id: "a1", text: "Branch A", parentId: "person" }, { id: "stepA", kind: "activity", tool: { name: "Read", ok: true }, parentId: "a1" },
      { id: "b1", text: "Branch B", parentId: "person" }, { id: "stepB", kind: "activity", tool: { name: "Read", ok: true }, parentId: "b1" },
    ];
    expect(ids(fixture(rows, "stepB")())).toEqual(["person", "b1", "stepB"]);
    expect(ids(fixture(rows, "stepA")())).toEqual(["person", "a1", "stepA"]);
  });
});
