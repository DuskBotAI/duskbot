// A stand-in for the @anthropic-ai/claude-code npm package, laid out as npm does on this OS (a link in bin, or a .cmd).
import { execFile } from "node:child_process";
import { existsSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { resolveCli } from "../procs.ts";

const windows = process.platform === "win32";
export const PACKAGE = "@anthropic-ai/claude-code";
export const modulesOf = (prefix: string) => windows ? join(prefix, "node_modules") : join(prefix, "lib", "node_modules");
export const binOf = (prefix: string) => windows ? prefix : join(prefix, "bin");
export const claudeOf = (prefix: string) => join(binOf(prefix), windows ? "claude.cmd" : "claude");

/** `full` starts everywhere, `beside` only in npm's working folder, `mute` answers `--version` alone, `refuses` does not know the
 * models question, `old-node` cannot run a session on this Node, `broken` is npm's launcher without its program. */
export type Kind = "full" | "beside" | "mute" | "refuses" | "old-node" | "broken";

const program = (version: string, kind: Kind) => `#!${process.execPath}
const args = process.argv.slice(2), { existsSync, writeFileSync } = require("node:fs"), kind = ${JSON.stringify(kind)};
if (kind === "broken" || (kind === "beside" && !__filename.includes(".dusk-stage-"))) { console.error("Error: claude native binary not installed."); process.exit(1); }
if (args.includes("--version")) console.log("${version} (Claude Code)");
else if (args[0] === "auth" && args[1] === "status") { console.log(JSON.stringify({ loggedIn: false })); process.exit(1); }
else if (args[0] === "auth") {
  console.log("If the browser didn't open, visit: https://claude.com/cai/oauth/authorize?code=true&client_id=${version}&state=abc\\nPaste code here if prompted > ");
  process.stdin.resume();
}
else if (args[0] === "--help") console.log("");
else if (args.includes("stream-json")) {
  if (kind === "mute") { console.error("Error: Cannot find module './session.js'"); process.exit(1); }
  if (kind === "old-node") { console.error("Error: this Node.js version is not supported"); process.exit(1); }
  if (kind === "refuses") { console.error("error: unknown option '--input-format'"); process.exit(1); }
  process.stdin.once("data", (line) => console.log(JSON.stringify({ type: "control_response", response: { subtype: "success", request_id: JSON.parse(String(line)).request_id, response: { models: [{ value: "claude-opus-5-6" }] } } })));
} else {
  const { FAKE_CLAUDE_STARTED: started, FAKE_CLAUDE_GO: go } = process.env;
  if (started) writeFileSync(started, "");
  const wait = setInterval(() => { if (!go || existsSync(go)) { clearInterval(wait); console.log("answered by ${version}"); process.exit(0); } }, 20);
}
`;

export function layClaude(prefix: string, version: string, kind: Kind = "full"): void {
  const home = join(modulesOf(prefix), ...PACKAGE.split("/"));
  mkdirSync(home, { recursive: true });
  mkdirSync(binOf(prefix), { recursive: true });
  writeFileSync(join(home, "claude.js"), program(version, kind), { mode: 0o755 });
  rmSync(claudeOf(prefix), { force: true });
  if (windows) writeFileSync(claudeOf(prefix), `@echo off\r\n"${process.execPath}" "%~dp0\\node_modules\\@anthropic-ai\\claude-code\\claude.js" %*\r\n`);
  else symlinkSync(`../lib/node_modules/${PACKAGE}/claude.js`, claudeOf(prefix));
}

/** npm install, as the package's installer calls it. */
export const npmLays = (version: string, kind: Kind = "full") => async (args: string[]) => {
  layClaude(args[args.indexOf("--prefix") + 1]!, version, kind);
  return { code: 0, output: "" };
};

/** What the command answers now, null when it does not start. */
export function answers(cli: string): Promise<string | null> {
  if (!existsSync(cli)) return Promise.resolve(null);
  const { command, args } = resolveCli(cli, ["--version"]);
  return new Promise((resolve) => execFile(command, args, (error, stdout) => resolve(error ? null : stdout.trim().split(" ")[0]!)));
}
