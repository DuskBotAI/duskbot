import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { batteryFromPmset, batteryFromSysfs } from "./power-source.ts";

describe("power source", () => {
  it("reads macOS pmset", () => {
    expect(batteryFromPmset("Now drawing from 'Battery Power'\n -InternalBattery-0 (id=1)\t80%; discharging")).toBe(true);
    expect(batteryFromPmset("Now drawing from 'AC Power'\n -InternalBattery-0 (id=1)\t100%; charged")).toBe(false);
  });

  it("reads Linux power supplies, and a machine with no mains supply reads as mains", () => {
    const root = mkdtempSync(join(tmpdir(), "power-"));
    try {
      const supply = (name: string, type: string, online?: string) => {
        mkdirSync(join(root, name));
        writeFileSync(join(root, name, "type"), `${type}\n`);
        if (online !== undefined) writeFileSync(join(root, name, "online"), `${online}\n`);
      };
      supply("BAT0", "Battery");
      expect(batteryFromSysfs(root)).toBe(false);
      supply("AC", "Mains", "0");
      expect(batteryFromSysfs(root)).toBe(true);
      writeFileSync(join(root, "AC", "online"), "1\n");
      expect(batteryFromSysfs(root)).toBe(false);
      expect(batteryFromSysfs(join(root, "missing"))).toBe(false);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
