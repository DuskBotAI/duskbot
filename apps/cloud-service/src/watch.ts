// The watch: a small root service on a cloud's machine that looks at computing programs every few seconds, ends a miner with
// what restarts and relays it, and measures what the processor is spent on. The mining guard (pools.ts) puts it on a
// machine and reads its report; docs/mining-watch.md says how it is run.
import { createHash } from "node:crypto";
import { gzipSync } from "node:zlib";
import { shellQuote } from "../../dashboard/server/clouds/bootstrap.ts";
import type { MachineUse as TrialUse, UseWindow } from "../../dashboard/server/billing/trial-use.ts";
import type { MachineUse, OtherProgram, ProcessorUse } from "./machine-use.ts";
import { ROUNDING_SCRIPT } from "./rounding.ts";
import { WATCH_SCRIPT } from "./watch-script.ts";

const DIR = "/usr/local/lib/dusk-watch", RUN = "/run/dusk-watch", STATE = "/var/lib/dusk-watch", NAME = "dusk-watch.service", UNIT_FILE = `/etc/systemd/system/${NAME}`;
const UNIT = `[Unit]
Description=dusk bot machine watch
StartLimitIntervalSec=0

[Service]
ExecStart=/usr/bin/python3 -I -S ${DIR}/watch.py
Restart=always
RestartSec=2
RestartPreventExitStatus=77
SuccessExitStatus=77
Nice=-5
OOMScoreAdjust=-900
MemoryMax=96M
DevicePolicy=closed
TasksMax=16
RuntimeDirectory=dusk-watch
RuntimeDirectoryMode=0700
StateDirectory=dusk-watch
StateDirectoryMode=0700
UMask=0077
NoNewPrivileges=yes
ProtectSystem=strict
PrivateNetwork=yes
CapabilityBoundingSet=CAP_SYS_PTRACE CAP_DAC_READ_SEARCH CAP_KILL CAP_CHECKPOINT_RESTORE

[Install]
WantedBy=multi-user.target
`;
/** a report older than this is no longer the watch's word: it is written every ten seconds */
const FRESH_SECONDS = 30;
/** whether the watch looks after a cloud, by its id and whether it is on a free trial */
export type WatchScope = (cloudId: string, trial: boolean) => boolean;
/** DUSK_MINING_WATCH: `off` (blank too), `trials`, `all`, or the ids of single clouds, comma separated */
export function watchScope(value: string | undefined): WatchScope {
  const said = value?.trim() ?? "";
  if (said === "" || said === "off") return () => false;
  if (said === "all") return () => true;
  if (said === "trials") return (_, trial) => trial;
  const ids = said.split(",").map(id => id.trim());
  if (!ids.every(id => /^c[0-9a-f]{24}$/.test(id))) throw new Error("Invalid DUSK_MINING_WATCH.");
  return id => ids.includes(id);
}

export interface WatchPackage { version: string; install: string }
/** the watch: its version, and the command that puts it on a machine or replaces another version of it. Every file is
 *  written and checked in a folder only root can open, then renamed in, the version last, so one cut off half way is
 *  installed again and two at once do not mix. Prints `watch installed` */
export function watchPackage(): WatchPackage {
  const files: Array<[path: string, content: string]> = [[`${DIR}/watch.py`, WATCH_SCRIPT], [`${DIR}/rounding.py`, ROUNDING_SCRIPT], [UNIT_FILE, UNIT]], version = createHash("sha256").update(JSON.stringify(files)).digest("hex").slice(0, 16);
  const all = [...files, [`${DIR}/version`, version] as const], sha = (content: string) => createHash("sha256").update(content).digest("hex");
  const write = all.map(([, content], n) => `echo ${gzipSync(content, { level: 9 }).toString("base64")} | base64 -d | gzip -dc > $t/${n}`).join("; ");
  const place = all.map(([path, content], n) => `echo "${sha(content)}  $t/${n}" | sha256sum -c >/dev/null; mv -f $t/${n} ${path}`).join("; ");
  return { version, install: `sudo -n bash -c ${shellQuote(`set -euo pipefail; umask 077; [ -x /usr/bin/python3 ]; install -d -m 0700 ${DIR}; t=$(mktemp -d ${DIR}/new.XXXXXX); trap "rm -rf $t" EXIT; ${write}; ${place}; systemctl daemon-reload; systemctl enable ${NAME} >/dev/null 2>&1; systemctl restart ${NAME}; echo "watch installed"`)}` };
}
/** whose cloud it is, which decides what may be ended there (watch-script.ts, ENDS) */
export type WatchMode = "trial" | "customer" | "none";
/** prints `watch <report>` when this version of the watch reported just now, and marks it read. Without one, or when the
 *  watch says it cannot judge everything, runs `otherwise`. Tells the watch first what it may end */
export function watchReadCommand(version: string, otherwise: string, mode: WatchMode): string {
  const read = `[ -d ${RUN} ] && echo ${mode} > ${RUN}/mode; f=${RUN}/report; age=$(( $(date +%s) - $(stat -c %Y $f) )) && [ "\${age#-}" -le ${FRESH_SECONDS} ] && cat $f && touch ${RUN}/read`;
  return `ok=; said=$(sudo -n sh -c ${shellQuote(read)} 2>/dev/null); case "$said" in '{"v":"${version}",'*) echo "watch $said"; ok=1 ;; esac; case "$ok$said" in 1*'"unjudged":false'*) ;; *) ${otherwise} ;; esac`;
}
/** takes the watch off; also right on a machine that never had it */
export const WATCH_REMOVE = `if sudo -n test -e ${UNIT_FILE} -o -e ${DIR}; then sudo -n systemctl disable --now ${NAME} >/dev/null 2>&1; sudo -n rm -rf ${UNIT_FILE} ${DIR} ${STATE} && sudo -n systemctl daemon-reload && ! sudo -n systemctl is-active --quiet ${NAME} || exit 1; fi`;

/** `spared`: finds that were only reported and still run; `held`: the proven ones among them */
export interface WatchReport { id: string; ended: number; sure: number; spared: number; held: number; busy: number; total: number; use: MachineUse }
const whole = (n: unknown): n is number => typeof n === "number" && Number.isSafeInteger(n) && n >= 0;
const amount = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n) && n >= 0;
const flag = (value: unknown): value is boolean => typeof value === "boolean";
/** more than any machine we rent has: a report's numbers are cut to it */
const CORES_MAX = 256, MEMORY_MB_MAX = 4 * 1024 * 1024;
type Loose = Record<string, unknown>;
const object = (value: unknown): value is Loose => !!value && typeof value === "object" && !Array.isArray(value);
function processorUse(value: unknown, processors: number, most: number): ProcessorUse | null {
  if (!object(value)) return null;
  const { minutes, home, turns, computers, browsers, other, top } = value, there = Math.min(processors, CORES_MAX);
  if (!amount(minutes) || !amount(home) || !amount(turns) || !amount(computers) || !amount(browsers) || !amount(other)) return null;
  const span = Math.min(minutes, most), seconds = (n: number) => Math.min(n, there * Math.max(span, 0.1) * 60);
  let biggest: OtherProgram | null = null;
  if (top !== null) {
    if (!object(top)) return null;
    const { name, seconds: spent, cores, memoryMb, orphan, outside, steady } = top;
    if (name !== null && (typeof name !== "string" || !/^[A-Za-z0-9._+-]{1,24}$/.test(name)) || !amount(spent) || !amount(cores) || !amount(memoryMb) || !flag(orphan) || !flag(outside) || !flag(steady)) return null;
    biggest = { name: name as string | null, seconds: seconds(spent), cores: Math.min(cores, there), memoryMb: Math.min(memoryMb, MEMORY_MB_MAX), orphan, outside, steady };
  }
  return { minutes: span, home: seconds(home), turns: seconds(turns), computers: seconds(computers), browsers: seconds(browsers), other: seconds(other), top: biggest };
}
/** a reading as the trial rules take it: windows by their two ends, and only full ones */
export function trialUseOf(use: MachineUse, serverId: string): TrialUse {
  const window = (one: ProcessorUse, minutes: number): UseWindow | null => one.minutes < minutes * 0.9 ? null
    : { from: use.at - one.minutes * 60_000, to: use.at, seconds: { home: one.home, bots: one.turns, docker: one.computers, browser: one.browsers, other: one.other } };
  const { top } = use.ten;
  return { serverId, at: use.at, cores: use.cores, tenMinutes: window(use.ten, 10), hour: window(use.hour, 60),
    top: top && { seconds: top.seconds, cores: top.cores, memoryMb: top.memoryMb, orphan: top.orphan, longConnection: top.outside }, traced: use.traced, unjudged: use.unjudged };
}
/** the report in a look's output, null when there is none or it is not one */
export function readWatch(out: string, version: string, at: number): WatchReport | null {
  const line = /^watch (\{.*\})$/m.exec(out)?.[1];
  if (!line) return null;
  let said: unknown;
  try { said = JSON.parse(line); } catch { return null; }
  if (!object(said) || said.v !== version || typeof said.id !== "string" || !/^[0-9a-f]{16}$/.test(said.id)) return null;
  const { id, ended, sure, cpu, cores, traced, unjudged, spared, held } = said;
  if (!whole(cores)) return null;
  const ten = processorUse(said.ten, cores, 10), hour = processorUse(said.hour, cores, 60);
  if (!whole(ended) || !whole(sure) || !whole(spared) || !whole(held) || !flag(traced) || !flag(unjudged) || !Array.isArray(cpu) || !whole(cpu[0]) || !whole(cpu[1]) || !ten || !hour) return null;
  return { id, ended, sure: Math.min(sure, ended), spared, held: Math.min(held, spared), busy: Math.min(cpu[0], cpu[1]), total: cpu[1], use: { at, cores: Math.min(cores, CORES_MAX), traced, unjudged, ten, hour } };
}
