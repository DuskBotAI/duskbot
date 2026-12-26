// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { splitReplyBlocks } from "@/lib/formatted-reply";
import { formatTranscriptMarkdown } from "@/lib/export-transcript";
import { copyMessage } from "@/lib/message-copy";
import { closeOpenMarks } from "@/lib/text-reveal";
import { replySummary } from "@/lib/transcript-announcer";
import { ReplyBlocks } from "../ReplyBlocks";
import { ChatMarkdown } from "../ChatMarkdown";
import { CardHostContext } from "./card-host";

const DINNER = "Here:\n\n```card\n# Dinner\nBill: $10 to $200, $60\nTip: 0% to 30%, 18%\nTotal = Bill * (1 + Tip / 100)\n- [x] Book\n[Split it by 4]\n```";
let root: Root;
let host: HTMLDivElement;
const send = vi.fn();
const draw = (text: string, canSend = true) => act(() => root.render(createElement(CardHostContext, { value: { color: "green", ...(canSend ? { send } : {}) } },
  createElement(ReplyBlocks, { blocks: splitReplyBlocks(text), render: (block) => createElement(ChatMarkdown, { text: block }) }))));

beforeEach(() => {
  vi.stubGlobal("requestAnimationFrame", undefined);
  const kept = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => { kept.set(key, value); } });
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => { act(() => root.unmount()); host.remove(); send.mockReset(); vi.unstubAllGlobals(); });

describe.each(["bubble", "tiles", "answer"])("a chat card drawn as %s", (look) => {
  beforeEach(() => localStorage.setItem("dusk.cardLook", look));

  it("follows its slider from the keyboard", () => {
    draw(DINNER);
    expect(host.querySelector(`[data-chat-card="${look}"]`)?.getAttribute("aria-label")).toBe("Dinner");
    const [bill] = host.querySelectorAll<HTMLElement>("[role=slider]");
    expect(bill!.getAttribute("aria-label")).toBe("Bill");
    expect(bill!.getAttribute("aria-valuetext")).toBe("$60, Total $70.80");
    act(() => { bill!.dispatchEvent(new KeyboardEvent("keydown", { key: "End", bubbles: true })); });
    expect(bill!.getAttribute("aria-valuenow")).toBe("200");
    expect(host.textContent).toContain("$236");
  });

  it("sends a button's own words once a press", () => {
    draw(DINNER);
    const key = [...host.querySelectorAll("button")].find((button) => button.textContent === "Split it by 4")!;
    act(() => { key.click(); key.click(); });
    act(() => key.click());
    expect(send.mock.calls).toEqual([["Split it by 4"]]);
  });

  it("only shows a button's words where nothing can be sent", () => {
    draw(DINNER, false);
    expect(host.querySelector("button")).toBeNull();
    expect(host.textContent).toContain("Split it by 4");
  });

  it("draws every kind of line, with no markup of the model's own", () => {
    draw("```card\n# <b>T</b>\nGate: <img src=x onerror=alert(1)>\nPaid: 3/5\nRain: Mon 2, Tue 8, Wed 4\n| a | b |\n|---|---|\n| 1 | 2 |\nMore:\nplain words\n```");
    expect(host.querySelector("img, b")).toBeNull();
    for (const words of ["Gate", "3/5", "Mon", "plain words"]) expect(host.textContent).toContain(words);
  });
});

describe("a block that is no card", () => {
  it("shows its words, or its code", () => {
    draw("```card\nJust **words** here.\n```");
    expect(host.querySelector("[data-chat-card]")).toBeNull();
    expect(host.querySelector("strong")?.textContent).toBe("words");
    draw("```card\n{ \"a\": 1 }\n```");
    expect(host.querySelector(".chat-code-block")).not.toBeNull();
    draw("```yaml\nBill: 10\n```");
    expect(host.querySelector("[data-chat-card]")).toBeNull();
  });
});

describe("a card still being written", () => {
  it("shows whole lines only, and never less than it did", () => {
    let before = 0;
    for (let end = 0; end <= DINNER.length; end++) {
      const blocks = splitReplyBlocks(closeOpenMarks(DINNER.slice(0, end)));
      const card = blocks.find((block) => block.kind === "card");
      const lines = card ? card.text.split("\n").length - 2 : 0;
      expect(lines).toBeGreaterThanOrEqual(before);
      expect(blocks.filter((block) => block.kind === "prose").map((block) => block.text).join("")).not.toContain("`");
      before = lines;
    }
    expect(before).toBe(6);
  });

  it("is a slider from its first whole line", () => {
    draw(closeOpenMarks("```card\n# Dinner\nBill: $10 to $200, $60\nTi"));
    expect(host.querySelectorAll("[role=slider]")).toHaveLength(1);
    expect(host.textContent).not.toContain("Ti");
  });
});

it("copies as plain lines", async () => {
  const write = vi.fn(async (_items: unknown) => {});
  vi.stubGlobal("ClipboardItem", class { constructor(readonly parts: Record<string, Blob>) {} });
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: { write, writeText: write } });
  await copyMessage(DINNER);
  const item = (write.mock.calls[0]![0] as { parts: Record<string, Blob> }[])[0]!;
  const text = await item.parts["text/plain"]!.text();
  expect(text).toContain("Bill: $60");
  expect(text).toContain("Total: $70.80");
  expect(text).not.toMatch(/```|card|\[x\]/);
});

it("is exported and announced as plain lines", () => {
  const exported = formatTranscriptMarkdown({ title: "Nova", messages: [{ id: "m", role: "bot", kind: "text", text: DINNER, at: 1 }], exportedAt: new Date(0) });
  expect(exported).toContain("**Dinner**\nBill: $60");
  for (const text of [exported, replySummary(DINNER)]) expect(text).not.toMatch(/```|\[x\]|= Bill/);
});
