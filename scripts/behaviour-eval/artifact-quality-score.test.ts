import { describe, expect, it } from "vitest";
import { QUALITY_CASES } from "./artifact-quality-cases.ts";
import { aggregate, APP_RUBRIC, artifactErrors, docFacts, emojiIn, gradientHues, hexHue, nonTrivial, overflows, parseVerdict, sourceFlags, taskPass, type Measure, type TaskRow } from "./artifact-quality-score.ts";

const measure = (over: Partial<Measure> = {}): Measure => ({ width: 1440, rendered: true, scrollWidth: 1440, clientWidth: 1440, height: 1800, textChars: 900, elements: 80, canvases: 0, controls: 6,
  visibleText: "", bodyFont: "Inter", headingFont: "Fraunces", errors: [], ...over });
const verdict = (pass: boolean) => ({ scores: { subject: 4 }, score: 4, pass, why: "", misses: [] });
const appRow = (over: Partial<TaskRow> = {}): Omit<TaskRow, "pass"> => ({ id: "x", expect: "app", made: true, error: false, bytes: 10, widths: { 390: measure({ width: 390, scrollWidth: 390, clientWidth: 390 }), 1440: measure() },
  nonTrivial: { ok: true, why: "" }, verdict: verdict(true), ...over });

describe("cases", () => {
  it("has at least 16 tasks with unique ids, games marked playable and three docs", () => {
    expect(QUALITY_CASES.length).toBeGreaterThanOrEqual(16);
    expect(new Set(QUALITY_CASES.map((c) => c.id)).size).toBe(QUALITY_CASES.length);
    expect(QUALITY_CASES.filter((c) => c.play).map((c) => c.id).sort()).toEqual(["breakout", "memory-match", "snake"]);
    expect(QUALITY_CASES.filter((c) => c.expect === "doc")).toHaveLength(3);
  });
});

describe("overflow", () => {
  it("allows one pixel of rounding and no more", () => {
    expect(overflows({ scrollWidth: 391, clientWidth: 390 })).toBe(false);
    expect(overflows({ scrollWidth: 392, clientWidth: 390 })).toBe(true);
  });
});

describe("source flags", () => {
  it("reads hues of hex, rgb, hsl and named colours", () => {
    expect(hexHue("#ff0000")).toBe(0);
    expect(hexHue("#888")).toBeNull();
    expect(gradientHues("135deg, #667eea 0%, #764ba2 100%").map(Math.round)).toEqual([229, 270]);
    expect(gradientHues("to right, rgb(0, 0, 255), hsl(280, 80%, 50%), purple").map(Math.round)).toEqual([240, 280, 300]);
  });

  it("flags a purple-to-blue gradient but not a warm one", () => {
    expect(sourceFlags("background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);").purpleBlueGradient).toBe(true);
    expect(sourceFlags("background: linear-gradient(to bottom, #f5e6d3, #c98b5a);").purpleBlueGradient).toBe(false);
    expect(sourceFlags("background: linear-gradient(to bottom, #f5e6d3, #c98b5a);").gradients).toBe(1);
  });

  it("flags glow, glass and lorem, and names the fonts", () => {
    const flags = sourceFlags(`body{font-family:"Fraunces", serif} .b{box-shadow: 0 0 24px rgba(99,102,241,.6); backdrop-filter: blur(12px)} p{font-family: var(--x)}`);
    expect(flags).toMatchObject({ glow: true, glass: true, lorem: false, fontFamilies: ["Fraunces"] });
    expect(sourceFlags("box-shadow: 0 1px 2px rgba(0,0,0,.1)").glow).toBe(false);
    expect(sourceFlags("<p>Lorem ipsum dolor sit amet</p>").lorem).toBe(true);
    expect(sourceFlags("const s = { fontFamily: 'Space Grotesk, sans-serif' }").fontFamilies).toEqual(["Space Grotesk"]);
  });

  it("counts emoji but not the copyright sign or arrows", () => {
    expect(emojiIn("Fresh bread 🍞 daily ☕ ★ © 2026 → menu")).toEqual(["🍞", "☕"]);
  });
});

describe("doc facts", () => {
  it("counts the title, headings, tables and paragraph lengths", () => {
    const facts = docFacts("# Plan\n\nShort intro here.\n\n## Timeline\n\n| Week | Work |\n|---|---|\n| 1 | Kickoff |\n\n- a\n- b\n\nAnother paragraph with six words.");
    expect(facts).toMatchObject({ title: true, headings: 2, tables: 1, paragraphs: 2, longestParagraphWords: 5, lorem: false });
    expect(docFacts("Intro first\n\n# Late title").title).toBe(false);
  });
});

describe("non-trivial", () => {
  it("fails a blank page and a page that never rendered", () => {
    expect(nonTrivial({}, measure({ textChars: 20 })).ok).toBe(false);
    expect(nonTrivial({}, measure({ rendered: false })).ok).toBe(false);
    expect(nonTrivial({}, measure()).ok).toBe(true);
  });

  it("asks a game for a canvas or controls and a change after input", () => {
    expect(nonTrivial({ play: true }, measure({ textChars: 10, canvases: 1 }), { tried: ["keys"], changed: true }).ok).toBe(true);
    expect(nonTrivial({ play: true }, measure({ canvases: 1 }), { tried: ["keys"], changed: false }).ok).toBe(false);
    expect(nonTrivial({ play: true }, measure({ canvases: 0, controls: 2 })).ok).toBe(false);
  });
});

describe("judge answers", () => {
  it("reads the JSON and averages the scores", () => {
    const parsed = parseVerdict('ok {"scores":{"subject":4,"type":3,"colour":2,"content":5,"finish":4,"motion":3},"pass":false,"misses":["purple gradient"],"why":"generic"}', APP_RUBRIC);
    expect(parsed).toMatchObject({ score: 3.5, pass: false, misses: ["purple gradient"] });
  });

  it("refuses missing or out-of-range scores", () => {
    expect(parseVerdict('{"scores":{"subject":4},"pass":true}', APP_RUBRIC)).toBeNull();
    expect(parseVerdict('{"scores":{"subject":9,"type":3,"colour":2,"content":5,"finish":4,"motion":3},"pass":true}', APP_RUBRIC)).toBeNull();
    expect(parseVerdict("no json", APP_RUBRIC)).toBeNull();
  });
});

describe("errors and pass", () => {
  it("drops Chromium noise and repeats", () => {
    expect(artifactErrors(["Unrecognized Content-Security-Policy directive 'webrtc'.", "uncaught: TypeError: x", "uncaught: TypeError: x", " "])).toEqual(["uncaught: TypeError: x"]);
  });

  it("passes an app only when every gate holds", () => {
    expect(taskPass(appRow())).toBe(true);
    expect(taskPass(appRow({ widths: { 390: measure({ width: 390, scrollWidth: 500, clientWidth: 390 }), 1440: measure() } }))).toBe(false);
    expect(taskPass(appRow({ widths: { 390: measure({ errors: ["uncaught: x"] }), 1440: measure() } }))).toBe(false);
    expect(taskPass(appRow({ nonTrivial: { ok: false, why: "" } }))).toBe(false);
    expect(taskPass(appRow({ verdict: verdict(false) }))).toBe(false);
    expect(taskPass(appRow({ verdict: null }))).toBe(false);
    expect(taskPass({ ...appRow(), expect: "doc", widths: {} })).toBe(true);
  });

  it("keeps gateway errors out of the rates", () => {
    const rows: TaskRow[] = [{ ...appRow(), pass: true }, { ...appRow({ made: false, error: true, widths: {} }), pass: false }];
    expect(aggregate(rows)).toMatchObject({ tasks: 2, "gateway errors": 1, made: "100% (1/1)", pass: "100% (1/1)", "judge mean score (1-5)": 4 });
    const outage: TaskRow = { ...appRow({ verdict: null, judgeError: true }), pass: false };
    expect(aggregate([...rows, outage])).toMatchObject({ "judge unavailable": 1, made: "100% (2/2)", pass: "100% (1/1)" });
  });
});
