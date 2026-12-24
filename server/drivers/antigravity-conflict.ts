import { execFile } from "node:child_process";
import { resolve } from "node:path";

import { DATA_DIR } from "../config.ts";
import { antigravityRuntimesRoot } from "../engine-roots.ts";

export type ForeignAntigravity = "antigravity" | "gemini";

const PATTERNS: ReadonlyArray<[RegExp, ForeignAntigravity]> = [
  [/(?:^|[\\/])(?:agy|antigravity)(?:\.exe)?(?:\s|$)/iu, "antigravity"],
  [/Antigravity(?: IDE)?\.app[\\/]|[\\/]Antigravity(?: IDE)?\.exe|language_server_(?:macos|linux|windows)/iu, "antigravity"],
  [/Gemini\.app[\\/]|[\\/]Gemini\.exe|@google[\\/]gemini-cli|[\\/]bin[\\/]gemini(?:\s|$)/iu, "gemini"],
];

/** Which of the person's own Gemini or Antigravity programs a process list shows, leaving out dusk bot's managed copy. */
export function foreignAntigravityIn(commandLines: readonly string[], ownRoot: string): ForeignAntigravity[] {
  const plain = (text: string) => text.replaceAll("\\", "/").toLowerCase();
  const own = plain(resolve(ownRoot)).replace(/^[a-z]:/u, "");
  const found = new Set<ForeignAntigravity>();
  for (const line of commandLines) {
    if (plain(line).includes(own)) continue;
    for (const [pattern, kind] of PATTERNS) if (pattern.test(line)) found.add(kind);
  }
  return [...found];
}

/** Windows lists image names without folders, so dusk bot's own agy.exe could not be told apart there. */
function processList(platform: NodeJS.Platform): Promise<string[]> {
  if (platform === "win32") return Promise.resolve([]);
  return new Promise((resolveList) => {
    try {
      execFile("ps", ["-A", "-o", "command="], { timeout: 5_000, maxBuffer: 8 * 1024 * 1024, windowsHide: true }, (error, stdout) => {
        resolveList(error ? [] : String(stdout).split("\n").map((line) => line.trim()).filter(Boolean));
      });
    } catch {
      resolveList([]);
    }
  });
}

/** Empty when the list cannot be read: a conflict is then not claimed. */
export async function foreignAntigravityRunning(options: {
  dataDir?: string;
  platform?: NodeJS.Platform;
  list?: () => Promise<string[]>;
} = {}): Promise<ForeignAntigravity[]> {
  const lines = await (options.list ?? (() => processList(options.platform ?? process.platform)))();
  return foreignAntigravityIn(lines, antigravityRuntimesRoot(options.dataDir ?? DATA_DIR));
}
