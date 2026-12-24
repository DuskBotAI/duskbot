import { describe, expect, it } from "vitest";

import { askToUseMac, MAC_ASK_UNANSWERED_TEXT, MAC_ASK_WAIT_MS, resolveMacAsk } from "./cloud-ask.ts";
import { DEVICE_PROXY_TIMEOUT_MS } from "../harness-budget.ts";

function fakeBus() {
  const messages: any[] = [];
  const store = {
    groupByThread: () => null,
    appendMessage: (_threadId: string, message: any) => { const row = { id: `m${messages.length}`, ...message }; messages.push(row); return row; },
    projectBotForTask: () => ({ busy: true }),
    setTaskActivity: () => {},
    messagesFor: () => messages,
    patchMessage: (_threadId: string, id: string, patch: any) => { Object.assign(messages.find((row) => row.id === id), patch); return true; },
  };
  return { bus: { store } as any, messages };
}
const bot = { id: "nova", name: "Nova", color: "blue" } as any;

describe("a cloud bot's card for the Mac", () => {
  it("left unanswered, closes and tells the bot plainly that the person has not answered yet", async () => {
    const { bus, messages } = fakeBus();
    const answer = await askToUseMac(bus, bot, { threadId: "t1", generation: "g1" }, "mac_exec", { command: "sudo -n true" }, "runs as administrator", 30);
    expect(answer).toBe("unanswered");
    expect(messages[0].card).toMatchObject({ answered: "deny", dismissed: true });
    expect(MAC_ASK_UNANSWERED_TEXT).toMatch(/^The person has not answered the card in this chat yet, so it did not run, and the card closed after 5 minutes\./);
  });

  it("a command allowed at the last moment still gets its whole timeout inside the device call's limit", () => {
    expect(MAC_ASK_WAIT_MS).toBe(5 * 60_000);
    expect(MAC_ASK_WAIT_MS + (600 + 30) * 1000).toBeLessThan(DEVICE_PROXY_TIMEOUT_MS);
  });

  it("an answer before the wait ends is the person's", async () => {
    const { bus, messages } = fakeBus();
    const pending = askToUseMac(bus, bot, { threadId: "t2", generation: "g1" }, "mac_exec", { command: "sudo -n true" }, "runs as administrator", 60_000);
    expect(resolveMacAsk(messages[0].card.requestId, "allow")).toBe(true);
    expect(await pending).toBe("allow");
  });
});
