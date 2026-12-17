// What an npm install of the server knows about updating itself, kept in <data>/self-update.json: whether the owner
// turned it off, the update it swapped in and has not judged yet, and the versions that failed here and are not tried
// again unattended. Written by the server's own updater (server/self-update.ts), `duskbot update --auto/--no-auto` and
// the `duskbot serve` parent when a new version will not start.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { writeFileAtomic } from "./atomic.ts";

export const SELF_UPDATE_FILE = "self-update.json";

export interface SelfUpdatePending { from: string; to: string; at: number }
export interface SelfUpdateState {
  v: 1;
  /** false only when the owner turned automatic updates off */
  automatic: boolean;
  pending: SelfUpdatePending | null;
  refused: string[];
}

const VERSION = /^\d+\.\d+\.\d+$/;
const empty = (): SelfUpdateState => ({ v: 1, automatic: true, pending: null, refused: [] });

export function readSelfUpdate(dataDir: string): SelfUpdateState {
  try {
    const raw = JSON.parse(readFileSync(join(dataDir, SELF_UPDATE_FILE), "utf8")) as Partial<SelfUpdateState>;
    if (raw?.v !== 1) return empty();
    const pending = raw.pending && typeof raw.pending === "object" && VERSION.test(String(raw.pending.from)) && VERSION.test(String(raw.pending.to)) && Number.isFinite(raw.pending.at)
      ? { from: raw.pending.from, to: raw.pending.to, at: raw.pending.at } : null;
    return { v: 1, automatic: raw.automatic !== false, pending, refused: Array.isArray(raw.refused) ? raw.refused.filter((value) => VERSION.test(String(value))).slice(-10) : [] };
  } catch {
    return empty();
  }
}

export function updateSelfUpdate(dataDir: string, change: (state: SelfUpdateState) => void): SelfUpdateState {
  const state = readSelfUpdate(dataDir);
  change(state);
  state.refused = [...new Set(state.refused)].slice(-10);
  writeFileAtomic(join(dataDir, SELF_UPDATE_FILE), JSON.stringify(state) + "\n", { mode: 0o600 });
  return state;
}

/** why this install does not update itself by its owner's choice: DUSK_AUTO_UPDATE=0 on the host, or `duskbot update --no-auto` */
export function automaticOff(env: NodeJS.ProcessEnv, dataDir: string): "env" | "setting" | null {
  if (/^(0|off|false|no)$/i.test(env.DUSK_AUTO_UPDATE?.trim() ?? "")) return "env";
  return readSelfUpdate(dataDir).automatic ? null : "setting";
}

/** set by `duskbot serve` on the server it starts: that parent starts it again on RESTART_EXIT_CODE */
export const SERVE_PARENT_ENV = "DUSK_SERVE_PARENT";
