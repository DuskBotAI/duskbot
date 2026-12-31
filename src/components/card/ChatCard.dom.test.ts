// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { splitReplyBlocks } from "@/lib/formatted-reply";
import { formatTranscriptMarkdown } from "@/lib/export-transcript";
import { copyMessage } from "@/lib/message-copy";
import { closeOpenMarks } from "@/lib/text-reveal";
import { replySummary } from "@/lib/transcript-announcer";
import { installHaptics } from "@/mobile/haptics";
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

const card = () => host.querySelector<HTMLElement>("[data-chat-card]")!;
const press = (element: Element, key: string) => act(() => { element.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true })); });

describe("a chat card", () => {
  it("follows its slider, and is as it was left when it comes back", () => {
    draw(DINNER);
    expect(card().getAttribute("aria-label")).toBe("Dinner");
    const bill = () => host.querySelectorAll<HTMLElement>("[role=slider]")[0]!;
    expect(bill().getAttribute("aria-label")).toBe("Bill");
    expect(bill().getAttribute("aria-valuetext")).toBe("$60, Total $70.80");
    press(bill(), "End");
    expect(host.querySelector(".ck-number")?.textContent).toBe("$236");
    draw("gone");
    draw(DINNER);
    expect(bill().getAttribute("aria-valuenow")).toBe("200");
    expect(host.querySelector(".ck-number")?.textContent).toBe("$236");
  });

  it("moves its marks by transform alone", () => {
    draw(DINNER.replace("Dinner", "Lunch"));
    const slide = host.querySelector<HTMLElement>("[role=slider]")!;
    const before = [...slide.querySelectorAll<HTMLElement>("[data-slide]")].map((part) => part.style.transform);
    press(slide, "PageUp");
    const after = [...slide.querySelectorAll<HTMLElement>("[data-slide]")];
    expect(after).toHaveLength(3);
    after.forEach((part, index) => {
      expect(part.style.transform).not.toBe(before[index]);
      expect(part.getAttribute("style")).toBe(`transform: ${part.style.transform};`);
    });
  });

  it("sends a button's own words once a press, and only shows them where nothing can be sent", () => {
    draw(DINNER);
    const key = [...host.querySelectorAll("button")].find((button) => button.textContent === "Split it by 4")!;
    act(() => { key.click(); key.click(); });
    act(() => key.click());
    expect(send.mock.calls).toEqual([["Split it by 4"]]);
    draw(DINNER, false);
    expect(host.querySelector("button")).toBeNull();
    expect(host.textContent).toContain("Split it by 4");
  });

  it("keeps the steps the person ticks", () => {
    const list = "```card\n# Beach\n- [x] Hat\n- [ ] Towel\n- [ ] Book\n```";
    draw(list);
    const steps = () => [...host.querySelectorAll<HTMLElement>("[role=checkbox]")];
    expect(host.textContent).toContain("1/3");
    act(() => steps()[1]!.click());
    press(steps()[2]!, " ");
    expect(host.textContent).toContain("3/3");
    draw("gone");
    draw(list);
    expect(steps().map((step) => step.getAttribute("aria-checked"))).toEqual(["true", "true", "true"]);
    act(() => steps()[0]!.click());
    expect(host.textContent).toContain("2/3");
  });

  it("plays a tick for a step, success for the last one, and nothing when it is drawn", async () => {
    const haptic = vi.fn();
    await installHaptics({ haptic, prefs: { get: async () => null, set: async () => {} } } as unknown as Parameters<typeof installHaptics>[0]);
    let now = 1_000;
    vi.spyOn(performance, "now").mockImplementation(() => (now += 100));
    draw("```card\n- [ ] One\n- [ ] Two\n```\n\n[Go on]");
    expect(haptic).not.toHaveBeenCalled();
    const [one, two] = host.querySelectorAll<HTMLElement>("[role=checkbox]");
    act(() => one!.click());
    act(() => two!.click());
    act(() => host.querySelector("button")!.click());
    expect(haptic.mock.calls.map(([kind]) => kind)).toEqual(["selection", "success", "light"]);
    vi.restoreAllMocks();
  });

  it("draws every item of every shared fixture, with no markup of the model's own", () => {
    const fixtures = JSON.parse(readFileSync("shared/fixtures/chat-card-format.json", "utf8")) as { name: string; fence?: string; lines?: string; open?: boolean; plain?: string[] }[];
    for (const one of fixtures) {
      if (!one.plain) continue;
      draw(`\`\`\`${one.fence}${one.open ? " open" : ""}\n${one.lines}\n\`\`\``);
      const drawn = new Set(host.textContent!.match(/\p{L}{2,}/gu) ?? []);
      const words = [...host.querySelectorAll("[role=img]")].flatMap((chart) => chart.getAttribute("aria-label")!.match(/\p{L}{2,}/gu) ?? []);
      words.forEach((word) => drawn.add(word));
      for (const word of one.plain.join("\n").match(/\p{L}{2,}/gu) ?? []) if (word !== "to" && word !== "vs") expect([...drawn].join(" "), one.name).toContain(word);
    }
    draw("```card\n# <b>T</b>\nGate: <img src=x onerror=alert(1)>\n```");
    expect(host.querySelector("img, b")).toBeNull();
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
