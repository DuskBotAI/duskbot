import { describe, expect, it } from "vitest";
import { contrastRatio, mixSrgb, toOklch } from "@/lib/color-contrast";
import { MAUS_COLOR_NAMES } from "@/lib/mascot";
import { readFileSync } from "node:fs";
import { CARD_TINT, cardHue } from "./card-host";

const css = readFileSync("src/styles.css", "utf8");
/** Every skin's thread colour, so a card reads wherever the person has put it. */
const threads = [...new Set([...css.matchAll(/^\s*--color-app:\s*(#[0-9a-f]{6})/gim)].map((match) => match[1]!.toLowerCase()))];
const isDark = (hex: string) => contrastRatio(hex, "#ffffff") > 4.5;
const schemes = (value: string): Record<"light" | "dark", string> => {
  const both = /^light-dark\((#\w+), (#\w+)\)$/.exec(value);
  return both ? { light: both[1]!, dark: both[2]! } : { light: value, dark: value };
};

describe("a card's coloured words", () => {
  it.each(MAUS_COLOR_NAMES)("read at 4.5:1 on %s's own tint, over the chat and over the card, in every skin", (color) => {
    const hue = cardHue(color);
    const mark = schemes(hue["--card-hue"]!), words = schemes(hue["--card-hue-text"]!);
    expect(threads.length).toBeGreaterThan(8);
    for (const thread of threads) {
      const scheme = isDark(thread) ? "dark" : "light", ink = scheme === "dark" ? "#f5f5f5" : "#141414";
      for (const ground of [thread, mixSrgb(ink, thread, 0.06)]) {
        expect(contrastRatio(words[scheme], mixSrgb(mark[scheme], ground, CARD_TINT)), `${color} on ${ground}`).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(words[scheme], ground), `${color} straight on ${ground}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
});

describe("a card's lit marks", () => {
  it.each(MAUS_COLOR_NAMES)("stand apart from the unlit ones for %s, in every skin", (color) => {
    const hue = cardHue(color);
    const mark = schemes(hue["--card-hue"]!), onMark = schemes(hue["--card-hue-ink"]!);
    for (const thread of threads) {
      const scheme = isDark(thread) ? "dark" : "light", ink = scheme === "dark" ? "#f5f5f5" : "#141414";
      const unlit = mixSrgb(ink, mixSrgb(ink, thread, 0.06), 0.14);
      // a colour is told from grey by its hue as well; a grey bot has only its lightness
      const least = toOklch(mark[scheme]).c > 0.08 ? 1.6 : 4.5;
      expect(contrastRatio(mark[scheme], unlit), `${color} on ${thread}`).toBeGreaterThanOrEqual(least);
      expect(contrastRatio(onMark[scheme], mark[scheme]), `${color}'s tick`).toBeGreaterThanOrEqual(3);
    }
  });
});
