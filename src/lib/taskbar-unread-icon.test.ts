import { describe, expect, it } from "vitest";
import type { Bot } from "@/state/store";
import { botOverlayLookKey, latestUnreadBot } from "./taskbar-unread-icon";

const makeBot = (overrides: Partial<Bot> & { id: string; name: string }): Bot => ({
  threadId: `t-${overrides.id}`,
  title: "",
  description: "",
  notifications: true,
  color: "blue",
  unread: false,
  messages: [],
  modelSelection: { instanceId: "claude", model: "claude-opus-5-5" },
  ...overrides,
});

describe("Windows taskbar unread bot selection", () => {
  it("picks the most recently active visible unread bot and ignores hidden or read bots", () => {
    const older = makeBot({
      id: "nova",
      name: "Nova",
      color: "green",
      unread: true,
      tasks: [{ threadId: "t-nova", title: "Nova", createdAt: 100, updatedAt: 200, unread: true }],
    });
    const newer = makeBot({
      id: "andes",
      name: "Andes",
      color: "blue",
      mascotBody: "boxo",
      unread: true,
      tasks: [{ threadId: "t-andes", title: "Andes", createdAt: 100, updatedAt: 500, unread: true }],
    });
    const hidden = makeBot({
      id: "ghost",
      name: "Ghost",
      hidden: true,
      unread: true,
      tasks: [{ threadId: "t-ghost", title: "Ghost", createdAt: 100, updatedAt: 900, unread: true }],
    });
    const read = makeBot({
      id: "quill",
      name: "Quill",
      unread: false,
      tasks: [{ threadId: "t-quill", title: "Quill", createdAt: 100, updatedAt: 1000, unread: false }],
    });

    expect(latestUnreadBot([older, newer, hidden, read], undefined)?.id).toBe("andes");
    expect(latestUnreadBot([hidden, read], undefined)).toBeNull();
  });

  it("changes look key when the bot's mascot body, colour, face colour, or avatar changes", () => {
    const base = makeBot({ id: "andes", name: "Andes", color: "blue", mascotBody: "boxo" });
    const renamed = makeBot({ id: "andes", name: "Renamed", color: "blue", mascotBody: "boxo" });
    expect(botOverlayLookKey(base)).toBe(botOverlayLookKey(renamed));
    expect(botOverlayLookKey(base)).not.toBe(botOverlayLookKey({ ...base, color: "green" }));
    expect(botOverlayLookKey(base)).not.toBe(botOverlayLookKey({ ...base, mascotBody: "kit" }));
    expect(botOverlayLookKey(base)).not.toBe(botOverlayLookKey({ ...base, mascotFaceColor: "black" }));
    expect(botOverlayLookKey(base)).not.toBe(botOverlayLookKey({ ...base, avatarUrl: "/api/attachments/a.png" }));
  });
});
