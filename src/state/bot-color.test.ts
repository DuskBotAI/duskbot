import { expect, it } from "vitest";
import { userBubbleStyle } from "@/lib/user-bubble-tone";
import type { MausColor } from "@/lib/mascot";
import { initialState, reducer, type Bot, type BotAnnouncement } from "./store";

const bot: BotAnnouncement = {
  id: "bot", threadId: "thread", name: "Chaos", title: "", description: "", notifications: true, unread: false, color: "green",
  modelSelection: { instanceId: "fake", model: "m" }, tasks: [],
};
const unknown = "mauve" as MausColor;

it("a bot in a colour this build has no palette for is drawn in grey instead of crashing the chat", () => {
  expect(() => userBubbleStyle(unknown)).toThrow();
  const hydrated = reducer(initialState, { type: "hydrate", bots: [{ ...bot, color: unknown, messages: [] } as Bot], groups: [], computerControl: {} });
  expect(hydrated.bots[0]!.color).toBe("silver");
  expect(() => userBubbleStyle(hydrated.bots[0]!.color)).not.toThrow();

  const added = reducer(initialState, { type: "botAdded", bot: { ...bot, id: "other", color: unknown, messages: [] } as Bot });
  expect(added.bots[0]!.color).toBe("silver");

  const patched = reducer(reducer(initialState, { type: "botPatched", bot }), { type: "botPatched", bot: { ...bot, color: unknown } });
  expect(patched.bots[0]!.color).toBe("silver");
});

it("a bot's known colour and a patch that leaves the colour out are untouched", () => {
  const blue = reducer(initialState, { type: "botPatched", bot: { ...bot, color: "blue" } });
  const { color: _color, ...rest } = bot;
  const renamed = reducer(blue, { type: "botPatched", bot: { ...rest, name: "Calm" } as BotAnnouncement });
  expect(renamed.bots[0]).toMatchObject({ color: "blue", name: "Calm" });
});
