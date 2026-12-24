// Which OpenCode program a turn runs: the person's own copy on PATH, unless it is older than the build this app pins, in
// which case the pinned build runs, installed first when it is not here yet. OpenCode Go refuses requests without an
// x-opencode-session header ("MissingSessionID"), which older OpenCode builds never send.
import { statSync } from "node:fs";

import { appStandaloneProgram, installStandaloneEngine, isAppStandaloneCopy, standaloneAssetFor } from "../../engine-standalone.ts";
import { findCliCandidates } from "../../env-path.ts";
import { execCli } from "../../procs.ts";
import { OPENCODE_STANDALONE } from "./opencode-release.ts";
import { parseVersionTriple, versionAtLeast, versionFromProbe } from "./version-probe.ts";

export interface OpenCodePickDeps {
  own(): string | null;
  found(cli: string, path: string | undefined): string | undefined;
  version(program: string): Promise<string | null>;
  /** Installs the pinned build and gives its program, or null when this computer has none or the install failed. */
  install(): Promise<string | null>;
}

/** "0" keeps an outdated OpenCode on PATH instead of installing the pinned build for it. */
export const OPENCODE_AUTO_INSTALL_ENV = "DUSK_OPENCODE_AUTO_INSTALL";

const versions = new Map<string, Promise<string | null>>();

/** The `--version` a program answers, or null. An npm `opencode.cmd` shim runs what it wraps: Windows Node refuses to
 * spawn a .cmd without a shell (EINVAL, CVE-2024-27980). */
export function probeOpenCodeVersion(program: string): Promise<string | null> {
  let stamp = "-";
  try { const stat = statSync(program); stamp = `${stat.size}:${stat.mtimeMs}`; } catch {}
  const key = `${program}\u0000${stamp}`;
  let read = versions.get(key);
  if (!read) {
    read = new Promise((resolve) => execCli(program, ["--version"], { timeout: 8_000 }, (error, stdout, stderr) => resolve(error ? null : versionFromProbe(stdout, stderr))));
    versions.set(key, read);
  }
  return read;
}

const DEFAULT_DEPS: OpenCodePickDeps = {
  own: () => appStandaloneProgram(OPENCODE_STANDALONE),
  found: (cli, path) => (isAppStandaloneCopy(cli, undefined, path) ? undefined : findCliCandidates(cli, path)[0]),
  version: probeOpenCodeVersion,
  install: async () => {
    if (process.env[OPENCODE_AUTO_INSTALL_ENV] === "0" || !standaloneAssetFor(OPENCODE_STANDALONE)) return null;
    try {
      return (await installStandaloneEngine(OPENCODE_STANDALONE)).executablePath;
    } catch (error) {
      console.warn(`opencode: installing the pinned build for an outdated copy failed: ${error instanceof Error ? error.message : String(error)}`);
      return null;
    }
  },
};

/** The command to run for `cli`: the app's pinned build when the copy `cli` finds is older than it (or says no version),
 * installed first when an older version was read, else `cli` as set. A pinned build that does not answer --version is
 * passed over for `cli`. A path the person typed is always kept. */
export async function openCodeCommand(cli: string, path: string | undefined, deps: OpenCodePickDeps = DEFAULT_DEPS): Promise<{ command: string; env?: Record<string, string> }> {
  if (cli !== "opencode") return { command: cli };
  const found = deps.found(cli, path);
  if (!found) return { command: cli };
  const version = parseVersionTriple((await deps.version(found)) ?? "");
  const pinned = parseVersionTriple(OPENCODE_STANDALONE.version)!;
  if (version && versionAtLeast(version, pinned)) return { command: cli };
  const own = deps.own() ?? (version ? await deps.install() : null);
  // a pinned build Windows will not start (Smart App Control, an antivirus hold, a blocked download) fails every turn at
  // spawn, while the person's own copy still answers
  if (!own || !parseVersionTriple((await deps.version(own)) ?? "")) return { command: cli };
  return { command: own, env: { ...OPENCODE_STANDALONE.runEnv } };
}
