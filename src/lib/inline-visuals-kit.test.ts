// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

const folder = join(process.cwd(), "skills", "inline-visuals");
const kit = /<script>([\s\S]*)<\/script>/.exec(readFileSync(join(folder, "kit.html"), "utf8"))![1]!;
const guide = readFileSync(join(folder, "SKILL.md"), "utf8");
const steps = /<<'EOF'\n([\s\S]*?)\nEOF\n/.exec(guide)![1]!;
const curve = /needs no more than this:\n\n```js\n([\s\S]*?)\n```/.exec(guide)![1]!;

// happy-dom has no layout, no canvas and no clock of its own, so the test plays those parts.
let width = 740;
let queue: FrameRequestCallback[] = [];
function frames(count = 4): void {
  for (; count > 0; count--) queue.splice(0).forEach((draw) => draw(0));
}
function mount(drawing: string, at = 740): void {
  width = at;
  document.body.innerHTML = '<div id="app"></div>';
  new Function(`${kit}\n{\nconst v = viz("#app");\n${drawing}\n}`)();
  frames();
}
const stage = () => document.querySelector(".stage")!;
const texts = () => [...stage().querySelectorAll("text")].map((text) => text.textContent);
const button = (name: string) => [...document.querySelectorAll<HTMLButtonElement>(".viz button")].find((each) => each.textContent === name)!;
function slide(value: string): void {
  const slider = document.querySelector<HTMLInputElement>(".sliders input")!;
  slider.value = value;
  slider.dispatchEvent(new Event("input"));
  frames();
}

beforeEach(() => {
  queue = [];
  vi.stubGlobal("STILL", true);
  vi.stubGlobal("requestAnimationFrame", (draw: FrameRequestCallback) => queue.push(draw));
  vi.stubGlobal("cancelAnimationFrame", () => {});
  vi.stubGlobal("ResizeObserver", class { observe() {} });
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(() => ({ x: 0, y: 0, left: 0, top: 0, width, height: 20, right: width, bottom: 20, toJSON: () => ({}) }));
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({ measureText: (text: string) => ({ width: text.length * 6.5 }) } as never);
});

describe("inline-visuals kit", () => {
  it.each([["steps", steps], ["a curve", curve]])("draws the guide's example with %s, on a computer and on a phone", (_name, drawing) => {
    for (const at of [740, 330]) {
      mount(drawing, at);
      expect(stage().getAttribute("viewBox")).toMatch(new RegExp(`^0 0 ${at} \\d+$`));
      expect(stage().getAttribute("aria-label")).toBeTruthy();
      expect(stage().outerHTML).not.toMatch(/NaN|undefined|Infinity/);
      expect(document.getElementById("broken")).toBeNull();
    }
  });

  it("shows the current step in full, the ones before calmer and the ones to come faint", () => {
    mount(steps);
    const ranks = () => ["DISCOVER", "OFFER", "REQUEST", "ACK"].map((name) =>
      [...stage().querySelectorAll("text")].find((text) => text.textContent === name)!.getAttribute("opacity"));
    expect(ranks()).toEqual([null, "0.3", "0.3", "0.3"]);
    button("Next").click();
    button("Next").click();
    frames();
    expect(ranks()).toEqual(["0.55", "0.55", null, "0.3"]);
    expect(document.querySelector(".say .on")!.textContent).toBe("The laptop says it wants that one");
  });

  it("redraws for a slider, and leaves axes alone that hold every value", () => {
    mount(curve);
    const axis = () => texts().filter((text) => /^\d+( ms| V)?$/.test(text));
    const before = axis();
    expect(texts()).toContain("63% after 4 ms");
    slide("10");
    expect(texts()).toContain("63% after 10 ms");
    expect(axis()).toEqual(before);
    expect(stage().outerHTML).not.toMatch(/NaN|undefined|Infinity/);
  });

  it("puts the buttons and the decimals in the drawing's language", () => {
    mount(`viz.lang = "it";\n${steps}\nv.caption(viz.fmt(2.5));`);
    expect(button("Avanti")).toBeTruthy();
    expect(document.querySelector(".caption")!.textContent).toBe("2,5");
  });

  it("says what is wrong with a drawing instead of leaving an empty card", () => {
    expect(() => mount("v.stage(() => { missing(); });")).toThrow("missing is not defined");
    expect(document.getElementById("broken")!.textContent).toBe("This drawing has a mistake: missing is not defined");
  });
});
