// Which commands are a real engine CLI, and whether this server is a test fixture that must not launch one (engine-guard.ts).
import { existsSync, realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, delimiter, join, resolve, sep } from "node:path";

export const REAL_ENGINES = new Set(["claude", "codex", "cursor-agent", "gemini", "qwen", "hermes", "copilot", "opencode", "grok", "cline", "droid", "kimi", "agy"]);
const PACKAGES = /@anthropic-ai[\\/](?:claude-code|claude-agent-sdk)|@openai[\\/]codex|@google[\\/]gemini-cli|@github[\\/]copilot|@qwen-code[\\/]|@moonshot-ai[\\/]kimi-code|opencode-ai(?:[\\/]|@|$)/;

const realPathOf = (path: string) => { try { return realpathSync(path); } catch { return resolve(path); } };
const within = (path: string, roots: readonly string[]) => roots.some((root) => path === root || path.startsWith(root.endsWith(sep) ? root : root + sep));

/** the temporary folders a fixture lives in: this process's, and the system's whatever TMPDIR it was given (macOS keeps
 * each user's under /var/folders) */
export function temporaryRoots(env: NodeJS.ProcessEnv = process.env): string[] {
  const named = [tmpdir(), env.TMPDIR, env.TEMP, env.TMP].filter((one): one is string => Boolean(one));
  return [...new Set([...named, "/tmp", "/var/tmp", "/var/folders"].map(realPathOf))];
}

export const inTemporaryFolder = (path: string): boolean => within(realPathOf(path), temporaryRoots());

/** the real engine a command would launch, or null: an engine's executable outside `fixtures`, or a script of an
 * engine's package (the Agent SDK's bundled CLI included) outside them */
export function realEngine(command: unknown, args: readonly unknown[], fixtures: readonly string[], path = process.env.PATH ?? ""): string | null {
  const text = String(command ?? "");
  const words = [text.trim().split(/\s+/)[0] ?? "", ...args.map(String)];
  const shell = text.trim().split(/\s+/);
  if (probe(words.slice(1)) || probe(shell.slice(1))) return null;
  const installed = packageManaged([...shell, ...args.map(String)], fixtures, path);
  if (installed) return installed;
  for (const [index, word] of words.entries()) {
    const name = basename(word).toLowerCase().replace(/\.(?:exe|cmd|bat)$/, "");
    const engine = index === 0 && REAL_ENGINES.has(name) ? name : PACKAGES.exec(word)?.[0].replaceAll("\\", "/") ?? null;
    if (!engine) continue;
    // one that is not there cannot run (a runner with no engines installed fails it as before)
    const target = word.includes(sep) ? word : onPath(word, path);
    if (target && existsSync(target) && !within(realPathOf(target), fixtures)) return engine;
  }
  return null;
}

const PACKAGE_MANAGERS = new Set(["npm", "npx", "pnpm", "pnpx", "yarn", "bun", "bunx", "corepack"]);
/** a real package manager told to fetch an engine's package, wherever it would put it: that copy signs in like any other.
 * Looking one up, or a dry run, fetches none */
function packageManaged(words: readonly string[], fixtures: readonly string[], path: string): string | null {
  const at = words.findIndex((word) => PACKAGE_MANAGERS.has(basename(word).toLowerCase().replace(/\.(?:exe|cmd|bat)$/, "").replace(/-cli\.[cm]?js$/, "")));
  if (at !== 0 && !(at === 1 && /^node(?:\.exe)?$/.test(basename(words[0]!)))) return null;
  const engine = words.slice(at + 1).map((word) => PACKAGES.exec(word)?.[0].replaceAll("\\", "/")).find(Boolean);
  if (!engine || words.includes("--dry-run") || ["view", "info", "show", "outdated"].includes(words[at + 1] ?? "")) return null;
  const target = words[at]!.includes(sep) ? words[at]! : onPath(words[at]!, path);
  return target && existsSync(target) && !within(realPathOf(target), fixtures) ? engine : null;
}

/** a read-only question to an engine's CLI: what version, what flags, signed in or not */
function probe(args: readonly string[]): boolean {
  const rest = args.filter((one) => !one.endsWith(".js") && !one.endsWith(".mjs"));
  if (rest.length === 1 && ["--version", "-v", "version", "--help", "-h"].includes(rest[0]!)) return true;
  return rest.length >= 2 && ["auth", "login"].includes(rest[0]!) && rest[1] === "status";
}

/** where a bare command name resolves on `path`, as the spawn would find it */
function onPath(name: string, path: string): string | null {
  for (const folder of path.split(delimiter).filter(Boolean)) {
    const candidate = join(folder, name);
    if (existsSync(candidate)) return candidate;
  }
  return null;
}

/** whether this server runs as a test fixture: its data folder is a temporary one */
export function fixtureServer(env: NodeJS.ProcessEnv = process.env): boolean {
  const dataDir = env.DUSK_DATA_DIR;
  return Boolean(dataDir) && env.DUSK_ALLOW_REAL_ENGINES !== "1" && within(realPathOf(dataDir!), temporaryRoots(env));
}

/** where a fixture's own stand-ins live: the temporary folders and server/testing */
export function fixtureFolders(): string[] {
  return [...temporaryRoots(), realPathOf(new URL("./testing", import.meta.url).pathname)];
}
