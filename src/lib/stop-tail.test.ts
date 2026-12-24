import { describe, expect, it } from "vitest";
import type { Message } from "@/state/store";
import { PERSON_STOPPED_TURN_NAME } from "../../shared/client-cancel";
import { stoppedTail } from "./stop-tail";

const row = (id: string, extra: Partial<Message>): Message => ({ id, role: "bot", kind: "text", at: 1, ...extra } as Message);
const asked = row("u", { role: "user", text: "Write the report" });
const stopped = row("s", { kind: "activity", tool: { name: PERSON_STOPPED_TURN_NAME } });
const note = row("c", { kind: "compaction", compaction: { by: "person", summary: "", firstKeptId: "", foldedThroughId: "", tokensBefore: 0 } });

describe("the stop at the end of a chat", () => {
  it("is the last word once the person stopped the turn", () => {
    expect(stoppedTail([asked, stopped])).toEqual({ stopped: true });
    expect(stoppedTail([stopped, asked])).toEqual({ stopped: false });
  });

  it("carries a compaction asked for after the Stop, to draw it under the Stopped line", () => {
    expect(stoppedTail([asked, stopped, row("d", { kind: "digest" }), note])).toEqual({ stopped: true, note });
  });
});
