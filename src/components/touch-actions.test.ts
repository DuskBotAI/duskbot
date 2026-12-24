import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { compile } from "tailwindcss";
import { describe, expect, it } from "vitest";

// Tailwind v4 wraps every hover:/group-hover: rule in @media (hover: hover), so on a touch screen a hover-revealed
// control never shows: each needs a touch: counterpart and a keyboard-focus reveal.

const here = dirname(fileURLToPath(import.meta.url));
const srcRoot = join(here, "..");
const stylesPath = join(srcRoot, "styles.css");
const styles = readFileSync(stylesPath, "utf8");

// Keyed by file and a class-string snippet, so a stale entry fails instead of silently widening.
const notActions: Array<{ file: string; snippet: string; why: string }> = [
  { file: "components/CreateBotDialog.tsx", snippet: "group-hover/shape:opacity-12", why: "aria-hidden ring round a shape tile; the tile itself is the tap target and shows the chosen ring" },
  { file: "components/bot-panel/AvatarEditorCard.tsx", snippet: "group-hover/shape:opacity-12", why: "aria-hidden ring round a shape tile; the tile itself is the tap target and shows the chosen ring" },
  { file: "components/ComputerPanel.tsx", snippet: "opacity-80", why: "already visible at 80% without hover" },
  { file: "components/ChatView.tsx", snippet: "-ml-2.5 w-0 shrink-0 text-ink-secondary", why: "decorative chevron in the Simple bot pill; the whole pill is the tap target" },
  { file: "components/SidebarArchived.tsx", snippet: "shrink-0 opacity-60 transition-opacity", why: "an archived bot's avatar, dimmed until hovered; the whole row is the tap target and already visible" },
  { file: "components/SidebarArchived.tsx", snippet: "pr-7 opacity-60 transition-opacity", why: "an archived bot's name and preview, dimmed until hovered; the whole row is the tap target and already visible" },
  { file: "components/ComposerResizeEdge.tsx", snippet: "group-hover/edge:opacity-100", why: "aria-hidden grip hint on the composer's resize strip; the strip is the drag target and the arrow keys work on it, and the hint shows while it is dragged or focused" },
  { file: "components/SimpleModelMenu.tsx", snippet: "group-hover/heading:opacity-0", why: "the provider mark swaps for a grip only under a mouse; on touch the mark stays, and the heading itself is the drag target (Alt+Up/Down reorders from the keyboard)" },
  { file: "components/SimpleModelMenu.tsx", snippet: "group-hover/heading:opacity-100", why: "aria-hidden grip that replaces the provider mark under a mouse; nothing to tap, the heading is the drag target" },
];

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

type Literal = { file: string; line: number; text: string };

function classLiterals(): Literal[] {
  const found: Literal[] = [];
  for (const path of sourceFiles(srcRoot)) {
    const source = readFileSync(path, "utf8");
    for (const match of source.matchAll(/"([^"\n]*)"|`([^`]*)`/g)) {
      const text = match[1] ?? match[2] ?? "";
      if (!/group-hover(?:\/[\w-]+)?:/.test(text)) continue;
      found.push({
        file: relative(srcRoot, path).split("\\").join("/"),
        line: source.slice(0, match.index).split("\n").length,
        text,
      });
    }
  }
  return found;
}

const revealUtility = /group-hover(?:\/[\w-]+)?:(opacity-\d+|pointer-events-auto|pr-\[[^\]]+\])/g;

function missingTouchCounterparts(literal: Literal): string[] {
  const tokens = literal.text.split(/\s+/);
  const missing: string[] = [];
  for (const [, utility] of literal.text.matchAll(revealUtility)) {
    const has =
      utility === "opacity-0"
        ? tokens.includes("touch:opacity-0")
        : utility.startsWith("opacity-")
          ? tokens.some((token) => /^touch:opacity-(?:[1-9]\d*)$/.test(token))
          : tokens.includes(`touch:${utility}`);
    if (!has) missing.push(utility);
  }
  return missing;
}

function revealsOnFocus(text: string): boolean {
  return /(^|\s)(focus-visible|focus-within|group-focus-within(?:\/[\w-]+)?):opacity-100(\s|$)/.test(text);
}

function isNotAction(literal: Literal): boolean {
  return notActions.some((entry) => entry.file === literal.file && literal.text.includes(entry.snippet));
}

describe("hover-only actions on touch screens", () => {
  it("defines a touch variant for devices without hover", () => {
    expect(/@custom-variant touch \{\s*@media \(hover: none\), \(pointer: coarse\) \{\s*@slot;/.test(styles)).toBe(true);
  });

  it("compiles touch: utilities inside the no-hover media query and leaves hover gated to mice", async () => {
    const tailwindRoot = dirname(fileURLToPath(import.meta.resolve("tailwindcss/package.json")));
    const compiler = await compile(styles, {
      base: srcRoot,
      loadStylesheet: async (id, base) => {
        const path = id === "tailwindcss" ? join(tailwindRoot, "index.css") : id.startsWith("tailwindcss/")
          ? join(tailwindRoot, id.slice("tailwindcss/".length))
          : id.startsWith(".") ? join(base, id) : fileURLToPath(import.meta.resolve(id));
        return { path, base: dirname(path), content: readFileSync(path, "utf8") };
      },
    });
    const css = compiler.build(["touch:opacity-100", "group-hover:opacity-100"]);
    // One media query holding both conditions: a comma in the shorthand variant would be read as a selector list.
    expect(css).toMatch(/@media \(hover: none\), \(pointer: coarse\) \{\s*\.touch\\:opacity-100 \{\s*opacity: 100%;/);
    expect(css).not.toMatch(/\.touch\\:opacity-\d+ \(pointer/);
    expect(css).toMatch(/@media \(hover: hover\) \{\s*\.group-hover\\:opacity-100:is\(:where\(\.group\):hover \*\)/);
  });

  it("finds the hover-revealed controls it guards", () => {
    const literals = classLiterals().filter((literal) => !isNotAction(literal));
    expect(literals.length).toBeGreaterThanOrEqual(19);
  });

  it("gives every hover-revealed action a touch fallback", () => {
    const offenders = classLiterals()
      .filter((literal) => !isNotAction(literal))
      .flatMap((literal) => {
        const missing = missingTouchCounterparts(literal);
        return missing.length ? [`${literal.file}:${literal.line} needs touch:${missing.join(", touch:")}`] : [];
      });
    expect(offenders).toEqual([]);
  });

  it("reveals every hover-revealed action on keyboard focus", () => {
    const offenders = classLiterals()
      .filter((literal) => !isNotAction(literal) && /group-hover(?:\/[\w-]+)?:opacity-100/.test(literal.text))
      .filter((literal) => !revealsOnFocus(literal.text))
      .map((literal) => `${literal.file}:${literal.line}`);
    expect(offenders).toEqual([]);
  });

  it("keeps the not-an-action list current", () => {
    const literals = classLiterals();
    const stale = notActions.filter(
      (entry) => !literals.some((literal) => literal.file === entry.file && literal.text.includes(entry.snippet)),
    );
    expect(stale).toEqual([]);
  });
});
