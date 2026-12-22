// Whether this machine runs on battery, so background work that starts other programs can wait for mains power. Unknown
// (Windows, a server with no battery, a check that failed) reads as mains.
import { execFile } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const RECHECK_MS = 60_000;
let known = false;
let checkedAt = -Infinity;
let checking = false;

/** macOS `pmset -g ps` (13 to 15): its first line names the source, "Now drawing from 'Battery Power'". */
export function batteryFromPmset(output: string): boolean {
  return /drawing from 'Battery Power'/.test(output.split("\n")[0] ?? "");
}

/** Linux: on battery when a mains supply exists and is offline. */
export function batteryFromSysfs(root = "/sys/class/power_supply"): boolean {
  try {
    const supplies = readdirSync(root);
    const mains = supplies.filter((name) => readFileSync(join(root, name, "type"), "utf8").trim() === "Mains");
    return mains.length > 0 && mains.every((name) => readFileSync(join(root, name, "online"), "utf8").trim() === "0");
  } catch {
    return false;
  }
}

/** The last known answer at once; a newer one is read in the background at most once a minute. */
export function onBatteryPower(now = Date.now(), platform: NodeJS.Platform = process.platform): boolean {
  if (!checking && now - checkedAt >= RECHECK_MS) {
    checkedAt = now;
    if (platform === "darwin") {
      checking = true;
      execFile("/usr/bin/pmset", ["-g", "ps"], { timeout: 5_000, windowsHide: true }, (error, stdout) => {
        checking = false;
        known = !error && batteryFromPmset(String(stdout));
      });
    } else if (platform === "linux") {
      known = batteryFromSysfs();
    }
  }
  return known;
}
