import { describe, expect, it } from "vitest";
import { madeInChat, queryAfterTag, refChoices } from "./mention-refs";
import { refPicksFor, refsForSend, restoreRefPicks, withRefPeers } from "./mention-picks";
import type { Message } from "@/state/store";

const doc = (id: string, title: string) => ({ document: { botId: "b1", id, title } } as unknown as Message);
const artifact = (id: string, title: string) => ({ artifact: { id, title } } as unknown as Message);

describe("@ rows for things", () => {
  it("lists what the chat made, newest first and once each", () => {
    const made = madeInChat([doc("d_000000000001", "Q3 launch plan"), artifact("a1", "Pricing app"), doc("d_000000000001", "Q3 launch plan")]);
    expect(made.map((choice) => choice.value)).toEqual([
      { kind: "document", id: "d_000000000001", botId: "b1", label: "Q3 launch plan" },
      { kind: "artifact", id: "a1", label: "Pricing app" },
    ]);
  });

  it("filters every section by the query and leaves out this chat and untitled ones", () => {
    const choices = refChoices({
      query: "sup",
      made: madeInChat([doc("d_000000000001", "Q3 launch plan"), doc("d_000000000002", "Supplier table")]),
      threads: [
        { botId: "b1", botName: "Nova", threadId: "here", title: "Supplier here" },
        { botId: "b2", botName: "Quill", threadId: "t2", title: "Supplier call", activeAt: 2 },
        { botId: "b2", botName: "Quill", threadId: "t3", title: "New thread" },
      ],
      threadId: "here",
      files: [{ path: "/w/notes/supplier.txt", name: "supplier.txt", folder: "notes" }],
    });
    expect(choices.map((choice) => [choice.section, choice.value.label, choice.detail])).toEqual([
      ["made", "Supplier table", undefined],
      ["chats", "Supplier call", "Quill"],
      ["files", "supplier.txt", "notes"],
    ]);
  });

  it("stops searching once the query runs past a finished tag", () => {
    expect(queryAfterTag("Nova hello", ["Nova"])).toBe(true);
    expect(queryAfterTag("Nov", ["Nova"])).toBe(false);
  });
});

describe("ref picks", () => {
  it("sends only the picks the words still tag, without their labels", () => {
    const picks = refPicksFor("draft-refs");
    picks.pick({ kind: "document", id: "d_000000000001", botId: "b1", label: "Q3 launch plan" });
    picks.pick({ kind: "file", path: "/w/a.txt", label: "a.txt" });
    const kept = picks.refs("what does @Q3 launch plan say");
    expect(refsForSend(kept)).toEqual([{ kind: "document", id: "d_000000000001", botId: "b1" }]);
    expect(picks.refs("@Q3 launch planning")).toEqual([]);
    picks.clear();
    expect(picks.refs("@Q3 launch plan")).toEqual([]);
    restoreRefPicks("draft-refs", kept);
    expect(picks.labels()).toEqual(["Q3 launch plan"]);
  });

  it("paints a sent message's refs as mentions", () => {
    expect(withRefPeers([{ name: "Nova" }], [{ kind: "file", path: "/a.txt", label: "a.txt" }])).toEqual([{ name: "Nova" }, { name: "a.txt" }]);
  });
});
