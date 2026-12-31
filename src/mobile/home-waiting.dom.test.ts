// @vitest-environment happy-dom
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { Bot } from "@/state/store";

vi.mock("@/components/Avatar", async (original) => ({ ...await original<object>(), BotAvatar: () => null }));

const { PinnedTileFace, RowFace, pinnedTileLabel } = await import("./HomeScreen");

const bot = { id: "echo", name: "Echo", threadId: "t", messages: [], tasks: [] } as unknown as Bot;
const draw = (node: ReactNode) => {
  const page = document.createElement("div");
  page.innerHTML = renderToStaticMarkup(node);
  return page;
};

describe("a pinned bot that waits for the person", () => {
  const waiting: Bot = { ...bot, activity: "waiting-on-you" };

  it("says so under its name after its chat was read", () => {
    expect(draw(createElement(PinnedTileFace, { bot: waiting })).textContent).toBe("EchoNeeds you");
    expect(draw(createElement(PinnedTileFace, { bot })).textContent).toBe("Echo");
  });

  it("says so to a screen reader", () => {
    expect(pinnedTileLabel(waiting)).toBe("Echo, Needs you");
    expect(pinnedTileLabel(bot)).toBe("Echo");
  });
});

it("lets a chat's newest line choose its own direction, so a Hebrew line is cut at its end", () => {
  const preview = "הכול בסדר. הפגישה מחר";
  const row = draw(createElement(RowFace, { entry: { kind: "bot", id: "echo", bot, at: 0, preview, unread: false } }));
  expect(row.querySelector('[dir="auto"]')?.textContent).toBe(preview);
});
