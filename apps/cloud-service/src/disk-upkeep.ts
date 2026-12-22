import type { StoredCloud } from "../../dashboard/server/clouds/types.ts";
import { outageEntry } from "./audit.ts";
import type { Audit, AuditEntry } from "./audit.ts";
import { DISK_LINE } from "./home.ts";
import { SNAPSHOT_READ_MAX_MS } from "./instabox.ts";
import type { MachineImage, MachineProvider } from "./provider.ts";

export const DISK_UPKEEP_MS = 10 * 60_000;
/** checks in a row that cleaned what they could and left a disk under pressure before the operator is emailed */
export const DISK_ALERT_CHECKS = 3;
/** a backup makes its snapshot tar (an exec of up to 10 min) and then reads it (up to 2 hours, instabox.ts snapshotTar):
 *  within this of its last try the tar may still be wanted */
export const SNAPSHOT_BUSY_MS = 10 * 60_000 + SNAPSHOT_READ_MAX_MS + 5 * 60_000;

export interface DiskUse { pct: number; freeKb: number }
export interface DiskCheck {
  at: number;
  /** null when the machine could not be measured */
  root: DiskUse | null;
  data: DiskUse | null;
  freedKb: number;
  /** what the upkeep cleaned (`<step>`) or tried and failed to (`<step>-failed`) */
  steps: string[];
}
export interface DiskState {
  last: DiskCheck | null;
  /** a disk still under pressure after the upkeep, closed by the next check that finds both under the line */
  incident: { since: number; disks: string; checks: number; alerted: boolean } | null;
}

const pressed = (use: DiskUse | null) => use !== null && (use.pct >= DISK_LINE.pct || use.freeKb < DISK_LINE.freeKb);
/** the disks still under pressure after the check ("root", "data", "root data"), or "" */
export const pressedDisks = (check: DiskCheck) => [pressed(check.root) && "root", pressed(check.data) && "data"].filter(Boolean).join(" ");

export function parseDiskCheck(stdout: string, at: number): DiskCheck {
  const m = /^disk root (\d{1,3}) (\d+) data (\d{1,3}) (\d+) freed (\d+)((?: [a-z-]{1,24})*)$/.exec(stdout.trim().split("\n").at(-1)?.trim() ?? "");
  if (!m) return { at, root: null, data: null, freedKb: 0, steps: [] };
  return { at, root: { pct: Number(m[1]), freeKb: Number(m[2]) }, data: { pct: Number(m[3]), freeKb: Number(m[4]) }, freedKb: Number(m[5]), steps: m[6]!.trim().split(" ").filter(Boolean) };
}

export interface DiskUpkeepDeps {
  provider: MachineProvider;
  image: MachineImage;
  audit: Audit;
  alert?(entry: AuditEntry): void;
  now(): number;
  save(cloud: StoredCloud): void;
}

export function createDiskUpkeep(deps: DiskUpkeepDeps) {
  const log = (c: StoredCloud, action: string, reason: string, detail?: Record<string, string | number | boolean | null>) =>
    deps.audit.record({ cloudId: c.id, action, actor: "reconciler", reason, serverId: c.serverId, ...(detail ? { detail } : {}) });
  const outageKey = (c: StoredCloud, since: number) => `disk-${c.id}-${since}`;
  const outageTitle = (c: StoredCloud) => `cloud ${c.id.slice(0, 8)}: disk nearly full`;
  const minutes = (ms: number) => `${Math.max(1, Math.round(ms / 60_000))} min`;
  const gb = (kb: number) => `${(kb / 1024 / 1024).toFixed(1)} GB`;
  const usage = (check: DiskCheck) => `root ${check.root!.pct}% (${gb(check.root!.freeKb)} free), /data ${check.data!.pct}% (${gb(check.data!.freeKb)} free)`;

  function record(c: StoredCloud, why: string, check: DiskCheck) {
    const s: DiskState = (c.managed!.disk ??= { last: null, incident: null });
    s.last = check;
    if (!check.root) { deps.save(c); return; }
    const use = { root: check.root.pct, data: check.data!.pct, freedKb: check.freedKb };
    if (check.steps.length) log(c, "disk_cleaned", why, { ...use, steps: check.steps.join(":") });
    const disks = pressedDisks(check), open = s.incident;
    if (disks) {
      if (!open) log(c, "disk_full", why, { ...use, disks });
      const incident = { since: open?.since ?? check.at, disks, checks: (open?.checks ?? 0) + 1, alerted: open?.alerted ?? false };
      s.incident = incident;
      if (!incident.alerted && incident.checks >= DISK_ALERT_CHECKS) {
        incident.alerted = true;
        const text = `cloud ${c.id}: its disk stays nearly full after ${incident.checks} cleanups over ${minutes(check.at - incident.since)}: ${usage(check)}. `
          + "bot computers and the home fail to write once it is full. look at df -h, docker system df and du -xh -d1 /data on its machine.";
        console.log(`managed: ${text}`);
        deps.alert?.(outageEntry(true, check.at, c.id, outageKey(c, incident.since), outageTitle(c), text));
      }
    } else if (open) {
      log(c, "disk_ok", "recovered", { ...use, since: open.since });
      if (open.alerted) deps.alert?.(outageEntry(false, check.at, c.id, outageKey(c, open.since), outageTitle(c),
        `cloud ${c.id}: its disk has room again after ${minutes(check.at - open.since)}: ${usage(check)}.`));
      s.incident = null;
    }
    deps.save(c);
  }

  return {
    due(c: StoredCloud): boolean {
      const last = c.managed?.disk?.last?.at ?? null;
      return last === null || deps.now() - last >= DISK_UPKEEP_MS;
    },
    /** measures the home's disks and frees what can be had again when either is under pressure; never throws */
    async check(c: StoredCloud, why: string): Promise<DiskCheck | null> {
      if (!c.serverId || !c.managed) return null;
      const snapshotFree = (c.managed.lastBackupTryAt ?? 0) + SNAPSHOT_BUSY_MS <= deps.now();
      let stdout: string;
      try {
        stdout = (await deps.provider.run(c.serverId, deps.image.diskUpkeepCommand(snapshotFree), 600)).stdout;
      } catch (error) {
        console.warn(`managed: the disk upkeep of ${c.id} could not run: ${(error as Error).message}`);
        return null;
      }
      const check = parseDiskCheck(stdout, deps.now());
      record(c, why, check);
      return check;
    },
    state: (c: StoredCloud) => c.managed?.disk ?? null,
  };
}
export type DiskUpkeeps = ReturnType<typeof createDiskUpkeep>;
