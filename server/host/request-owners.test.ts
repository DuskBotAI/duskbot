import { describe, expect, it } from "vitest";
import { createRequestOwners } from "./request-owners.ts";

const message = (id: string) => ({ id, role: "user" as const, kind: "text" as const, text: "Record this." });
const receipt = { status: "completed" as const, title: "write", text: "stored" };
const deps = { settlePrevious: () => {}, draftsForNode: () => undefined };

describe("the request that owns finished work", () => {
  it("keeps the root and each assignment distinct even when a sibling interrupts a parked assignment", () => {
    const owners = createRequestOwners(deps);
    const root = owners.begin("chat", "root", message("one"), {}, true, false);
    owners.assignment("root", root.chatReceipts);
    root.chatReceipts.set("entry", receipt);
    const resume = (id: string) => owners.begin("chat", `${id}-dispatch`, message("one"), {
      cardContinuation: true, requestMessageId: "one", coordination: { id },
    }, false, false);
    const first = resume("first");
    expect(first.chatReceipts.size).toBe(0);
    first.chatReceipts.set("entry", { ...receipt, text: "first" });
    const second = resume("second");
    expect(second.chatReceipts.size).toBe(0);
    second.chatReceipts.set("entry", { ...receipt, status: "denied" });
    expect(resume("first").chatReceipts.get("entry")?.text).toBe("first");
    expect(resume("root").chatReceipts.get("entry")).toEqual(receipt);
    expect(resume("second").chatReceipts.get("entry")?.status).toBe("denied");
    owners.assignmentEnded("second");
    expect(owners.assignment("second").size).toBe(0);
  });

  it("shares a continuation, not a new message, an independent goal step or a stopped request", () => {
    const owners = createRequestOwners(deps);
    const initial = owners.begin("chat", "g1", message("one"), {}, true, false);
    initial.chatReceipts.set("entry", receipt);
    const again = (generation: string, messageId: string) => owners.begin("chat", generation, message(messageId), {
      cardContinuation: true, requestMessageId: messageId,
    }, false, false);
    expect(again("g2", "one").chatReceipts.get("entry")).toBe(receipt);
    expect(owners.get("chat")?.generations).toEqual(new Set(["g1", "g2"]));
    owners.get("chat")!.stopped = true;
    expect(again("g3", "one").chatReceipts.size).toBe(0);
    const next = owners.begin("chat", "g4", message("two"), {}, true, false);
    expect(next.chatReceipts.size).toBe(0);
    next.chatReceipts.set("entry", receipt);
    const goal = owners.begin("chat", "g5", message("two"), { cardContinuation: true, goalRunId: "goal" }, false, false);
    expect(goal.chatReceipts.size).toBe(0);
  });
});
