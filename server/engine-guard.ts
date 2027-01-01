// Security invariant: a server whose data folder is a temporary one (every test fixture's) never launches a real engine
// CLI. One would sign in with the person's own account (the Claude CLI reads its macOS Keychain sign-in whatever HOME
// says) and spend its usage. The first attempt ends the process, so a misconfigured fixture fails at once. Only the
// read-only probes a fixture's engine list makes (its version, help or sign-in status) still run.
// DUSK_ALLOW_REAL_ENGINES=1 is for the live checks that mean to use one.
import childProcess from "node:child_process";
import { syncBuiltinESMExports } from "node:module";
import { promisify } from "node:util";

import { fixtureFolders, fixtureServer, realEngine } from "./real-engines.ts";

export { fixtureServer, REAL_ENGINES, realEngine, temporaryRoots } from "./real-engines.ts";

export function guardRealEngines(fixtures: readonly string[], refuse: (engine: string, command: string) => never): void {
  const methods = ["spawn", "spawnSync", "execFile", "execFileSync", "exec", "execSync"] as const;
  const target = childProcess as unknown as Record<string, (...args: unknown[]) => unknown>;
  const check = (command: unknown, rest: unknown[]) => {
    const options = (Array.isArray(rest[0]) ? rest[1] : rest[0]) as { env?: NodeJS.ProcessEnv } | undefined;
    const engine = realEngine(command, Array.isArray(rest[0]) ? rest[0] : [], fixtures, options?.env?.PATH ?? process.env.PATH ?? "");
    if (engine) refuse(engine, [command, ...(Array.isArray(rest[0]) ? rest[0] : [])].map(String).join(" ").slice(0, 200));
  };
  for (const method of methods) {
    const original = target[method]! as ((...args: unknown[]) => unknown) & { [promisify.custom]?: (...args: unknown[]) => unknown };
    const guarded = function (this: unknown, command: unknown, ...rest: unknown[]) {
      check(command, rest);
      return Reflect.apply(original, this, [command, ...rest]);
    } as typeof original;
    // execFile and exec carry their own promisified form ({ stdout, stderr }); without it util.promisify resolves with stdout alone
    const promised = original[promisify.custom];
    if (promised) guarded[promisify.custom] = function (this: unknown, command: unknown, ...rest: unknown[]) {
      check(command, rest);
      return Reflect.apply(promised, this, [command, ...rest]);
    };
    target[method] = guarded;
  }
  syncBuiltinESMExports();
}

if (fixtureServer()) {
  guardRealEngines(fixtureFolders(), (engine, command) => {
    process.stderr.write(`engine guard: this test fixture tried to launch the real ${engine} CLI (${command}); give it a fixture engine\n`);
    process.exit(78);
  });
}
