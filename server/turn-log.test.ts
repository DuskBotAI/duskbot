import { describe, expect, it } from "vitest";
import { turnStartLogLine } from "./turn-log.ts";

describe("turnStartLogLine", () => {
  const turn = { botId: "bot-1", text: "what is six times seven", images: 0, depth: 0, card: false };

  it("never logs the words of a typed message, only how long it is", () => {
    const line = turnStartLogLine({ ...turn, spoken: false });
    expect(line).toBe("[dusk-turn] bot=bot-1 text=(23 chars) images=0 depth=0 card=false");
    expect(line).not.toContain("six");
    expect(turnStartLogLine({ ...turn, text: "secret plan ".repeat(40), spoken: false })).not.toMatch(/secret|plan/);
  });

  it("never logs words spoken on a Live call", () => {
    const line = turnStartLogLine({ ...turn, images: 1, depth: 0, card: true, spoken: true });
    expect(line).not.toContain("six times seven");
    expect(line).toBe("[dusk-turn] bot=bot-1 text=(spoken) images=1 depth=0 card=true");
  });
});
