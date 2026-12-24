import { execFileSync } from "node:child_process";
import { chmodSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { CLOUD_HOME } from "../../../electron/legacy-names.mjs";
import { homeControlScript } from "./home.ts";

const ORIGIN = "https://c1.dusk.example", UPSTREAM = "https://m1.instabox.example";
const dirs: string[] = [];
afterEach(() => { for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true }); });

/** runs the control script's `start` with systemctl, curl and sed stubbed: the home answers its health check on probe
 *  `answersOn` (counted from 1), or, with `answersAfterRestart`, only once it was restarted */
function runStart({ active, answersOn = 1, answersAfterRestart = false, patience }: { active: boolean; answersOn?: number; answersAfterRestart?: boolean; patience?: number }) {
  const dir = mkdtempSync(join(tmpdir(), "dusk-home-start-")); dirs.push(dir);
  const bin = join(dir, "bin"), etc = join(dir, "etc");
  execFileSync("mkdir", ["-p", bin, etc]);
  writeFileSync(join(etc, "home.env"), `DUSK_PUBLIC_URL=${ORIGIN}\nDUSK_CLOUD_UPSTREAM_HOST=${UPSTREAM.slice(8)}\n`);
  const stub = (name: string, body: string) => { writeFileSync(join(bin, name), `#!/bin/bash\n${body}\n`); chmodSync(join(bin, name), 0o755); };
  stub("systemctl", `echo "$*" >> ${dir}/systemctl.log
case "$1" in
  is-active) [ -f ${dir}/active ] ;;
  restart) touch ${dir}/active ${dir}/restarted ;;
  *) exit 0 ;;
esac`);
  stub("curl", `n=$(( $(cat ${dir}/probes 2>/dev/null || echo 0) + 1 )); echo $n > ${dir}/probes
${answersAfterRestart ? `[ -f ${dir}/restarted ]` : `[ "$n" -ge ${answersOn} ]`}`);
  stub("sed", "exit 0");
  if (active) writeFileSync(join(dir, "active"), "");
  const control = homeControlScript();
  let start = control.slice(control.indexOf("  start)"), control.indexOf("  stop)")).replaceAll(`${CLOUD_HOME.etc}/home.env`, join(etc, "home.env"));
  if (patience !== undefined) start = start.replace("patience=30", `patience=${patience}`);
  const script = `set -euo pipefail\napp=${dir}/app\ndesktop() { :; }\ncase "$1" in\n${start}\nesac\n`;
  let out = "", code = 0;
  try { out = execFileSync("bash", ["-c", script, "omb-home", "start", ORIGIN, UPSTREAM], { env: { ...process.env, PATH: `${bin}:${process.env.PATH}` }, encoding: "utf8" }); }
  catch (error) { const e = error as { status: number; stdout: string }; code = e.status; out = e.stdout; }
  return { out: out.trim(), code, restarted: existsSync(join(dir, "restarted")), probes: Number(readFileSync(join(dir, "probes"), "utf8")) };
}

describe.skipIf(process.platform === "win32")("omb-home start", () => {
  it("waits for a resumed home that is slow to answer instead of restarting it", () => {
    const run = runStart({ active: true, answersOn: 3 });
    expect(run).toMatchObject({ out: "started", code: 0, restarted: false, probes: 3 });
  });

  it("starts a home that is not running", () => {
    const run = runStart({ active: false, answersAfterRestart: true });
    expect(run).toMatchObject({ out: "started", code: 0, restarted: true });
  });

  it("restarts a running home that never answers within its patience", () => {
    const run = runStart({ active: true, answersAfterRestart: true, patience: 2 });
    expect(run).toMatchObject({ out: "started", code: 0, restarted: true });
    expect(run.probes).toBeGreaterThan(1);
  });
});
