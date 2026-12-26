import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { APP_LIMITS } from "../shared/app.ts";
import { loadBundledSkills, selectBundledSkills } from "./skill-library.ts";
import { removeTempDir } from "./testing/cleanup.ts";

describe("inline-visuals skill", () => {
  const folder = join(process.cwd(), "skills", "inline-visuals");
  const skills = loadBundledSkills(join(process.cwd(), "skills"));
  const guide = skills.find((skill) => skill.manifest.id === "inline-visuals")?.instructions ?? "";
  const ids = (text: string) => selectBundledSkills(text, [], skills).map((skill) => skill.manifest.id);
  const work = mkdtempSync(join(tmpdir(), "dusk-inline-visuals-"));
  afterAll(() => removeTempDir(work));
  // A CHROME that isn't there: the page is written the same way, and the test needs no browser.
  const draw = (args: string[], input?: string) =>
    spawnSync(process.execPath, [join(folder, "draw.mjs"), ...args], { cwd: work, input, encoding: "utf8", env: { ...process.env, CHROME: join(work, "no-browser") } });

  it("mounts when someone wants to see how something works, and stays out of other talk about pictures", () => {
    for (const text of [
      "Visualize how far a ball flies when I change the angle",
      "visualise the water cycle for me",
      "Explain visually how binary search finds a number",
      "How does a TCP handshake work? Draw me a diagram",
      "simulate a queue at a shop",
      "can you illustrate how a lens makes things sharp",
      "make an interactive graph of compound interest",
      "give me a step-through of how a DNS lookup works",
    ]) {
      expect(ids(text), text).toContain("inline-visuals");
    }
    for (const text of [
      "draw up a contract for the flat",
      "generate a photo of a cat",
      "show me how to export the invoices",
      "the interactive login fails",
      "fix the flight simulator settings",
      "send the drawings to the architect",
    ]) {
      expect(ids(text), text).not.toContain("inline-visuals");
    }
  });

  it("keeps the guide short and pointing at what is in its folder", () => {
    expect(Buffer.byteLength(guide)).toBeLessThan(13_000);
    expect(guide).toContain("draw.mjs");
    expect(guide).toContain("kit.html");
    expect(guide).toContain("show_html");
  });

  it("puts a drawing behind the kit, and still writes the page when there is no browser to check it", () => {
    const example = /<<'EOF'\n([\s\S]*?)\nEOF\n/.exec(guide)![1]!;
    const made = draw(["visuals/dhcp.html"], example);
    expect(made.stdout).toContain("visuals/dhcp.html is written, but the check could not run: no Chrome");
    expect(made.status).toBe(0);

    const page = readFileSync(join(work, "visuals", "dhcp.html"), "utf8");
    expect(page).toContain(`<div id="app"></div>\n<script>\n{\nconst v = viz("#app");\n${example}\n}\n</script>`);
    expect(Buffer.byteLength(page)).toBeLessThan(APP_LIMITS.htmlBytes / 4);
    expect(page.replaceAll("http://www.w3.org/2000/svg", "")).not.toMatch(/https?:|<script[^>]+src=|<link\b|@import/);
  });

  it("says how it is used, and refuses an empty drawing", () => {
    expect(draw([]).stdout).toContain("Use: node draw.mjs");
    const empty = draw(["visuals/empty.html"], "<script></script>");
    expect(empty.stdout).toContain("The drawing is empty.");
    expect(empty.status).toBe(1);
  });
});
