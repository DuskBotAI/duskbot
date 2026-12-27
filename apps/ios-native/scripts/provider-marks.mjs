// Writes the web app's provider marks (src/components/ProviderIcons.tsx) into the asset catalog as SVG image sets.
// Run from the repo root after `pnpm install`: node apps/ios-native/scripts/provider-marks.mjs
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const app = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const repo = resolve(app, "../..");
const require = createRequire(join(repo, "package.json"));
const { build } = require("esbuild");
const out = join(app, "App/Resources/Assets.xcassets/ProviderMarks");

const DRIVERS = {
  claude: "claudeAgent", openai: "codex", grok: "grokAgent", mistral: "mistral", meta: "meta", kimi: "kimiAgent", droid: "droidAgent",
  cursor: "cursorAgent", antigravity: "antigravityAgent", opencode: "opencodeGo", qwen: "qwenAgent", hermes: "hermesAgent",
  deepseek: "deepseekAgent", pi: "piAgent", copilot: "copilotAgent", greenference: "greenference", gemini: "geminiAgent",
  cline: "clineAgent", groq: "groq", cerebras: "cerebras", minimax: "minimax",
};
const PRESETS = ["azure", "aws", "cohere", "openrouter"];
const INK = { light: "#1C1C1C", dark: "#F5F5F5" };
/** Marks whose own file leaves a wide margin, reframed so every mark fills its box alike. */
const CROP = { pi: "117.2 117.2 565.6 565.6", droid: "71 71 366 366" };

const entry = `
  import { createElement } from "react";
  import { renderToStaticMarkup } from "react-dom/server";
  import { ProviderMark, PresetProviderMark } from "./src/components/ProviderIcons";
  export const driver = (driverKind) => renderToStaticMarkup(createElement(ProviderMark, { driverKind, size: 24 }));
  export const preset = (preset) => renderToStaticMarkup(createElement(PresetProviderMark, { preset, size: 24 }));
`;
const bundle = await build({
  stdin: { contents: entry, resolveDir: repo, loader: "tsx" }, bundle: true, write: false, format: "cjs", platform: "node", jsx: "automatic",
  alias: { "@": join(repo, "src") }, nodePaths: (process.env.NODE_PATH ?? "").split(":").filter(Boolean),
});
const module = { exports: {} };
new Function("module", "exports", "require", bundle.outputFiles[0].text)(module, module.exports, require);

/** The same path with every number apart. Apple's SVG reader (iOS 27) misreads arc flags run together ("0 000 .975"). */
function spaced(d) {
  return d.replace(/([a-zA-Z])([^a-zA-Z]*)/g, (_, command, rest) => {
    const numbers = [];
    const arc = command.toLowerCase() === "a";
    for (let at = 0; ;) {
      at += /^[\s,]*/.exec(rest.slice(at))[0].length;
      if (at >= rest.length) break;
      const flag = arc && [3, 4].includes(numbers.length % 7);
      const number = (flag ? /^[01]/ : /^[-+]?(?:\d+\.?\d*|\.\d+)/).exec(rest.slice(at))?.[0];
      if (!number) throw new Error(`can't read "${rest.slice(at, at + 20)}" in a path`);
      numbers.push(number);
      at += number.length;
    }
    return `${command}${numbers.join(" ")}`;
  });
}

function svg(name, markup) {
  const fill = /class="[^"]*fill-\[([^\]]+)\]/.exec(markup)?.[1];
  let text = markup.replace(/ class="[^"]*"/g, "").replace(/ aria-hidden="[^"]*"/g, "").replaceAll("currentColor", "var(--color-ink)")
    .replace("<svg ", `<svg xmlns="http://www.w3.org/2000/svg" ${fill ? `fill="${fill}" ` : ""}`);
  text = text.replace(/ d="([^"]*)"/g, (_, d) => ` d="${spaced(d)}"`);
  if (CROP[name]) text = text.replace(/viewBox="[^"]*"/, `viewBox="${CROP[name]}"`);
  if (!text.startsWith("<svg")) throw new Error(`${name} has no mark in ProviderIcons.tsx`);
  return text;
}

function write(name, markup) {
  const text = svg(name, markup);
  const ink = text.includes("var(--color-ink)");
  const template = ink && !/#[0-9a-f]{3,6}\b/i.test(text);
  const folder = join(out, `${name}.imageset`);
  mkdirSync(folder, { recursive: true });
  const images = [{ filename: `${name}.svg`, idiom: "universal" }];
  writeFileSync(join(folder, `${name}.svg`), `${text.replaceAll("var(--color-ink)", INK.light)}\n`);
  if (ink && !template) {
    images.push({ appearances: [{ appearance: "luminosity", value: "dark" }], filename: `${name}-dark.svg`, idiom: "universal" });
    writeFileSync(join(folder, `${name}-dark.svg`), `${text.replaceAll("var(--color-ink)", INK.dark)}\n`);
  }
  writeFileSync(join(folder, "Contents.json"), `${JSON.stringify({
    images, info: { author: "xcode", version: 1 },
    properties: { "preserves-vector-representation": true, "template-rendering-intent": template ? "template" : "original" },
  }, null, 2)}\n`);
}

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
writeFileSync(join(out, "Contents.json"), `${JSON.stringify({ info: { author: "xcode", version: 1 }, properties: { "provides-namespace": true } }, null, 2)}\n`);
for (const [name, kind] of Object.entries(DRIVERS)) write(name, module.exports.driver(kind));
for (const name of PRESETS) write(name, module.exports.preset(name));
