import { randomBytes } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { assetIn } from "../electron/app-update.mjs";
import { parseMap } from "../electron/app-update-blocks.mjs";
import { checkAssets, releaseAssets, writeBlockMaps } from "./release-assets.ts";
import { sha256sums } from "./release-manifest.ts";

const dirs: string[] = [];
afterEach(() => { for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true }); });

describe("block maps for delta updates", () => {
  it("are cut from each update file in the folder and listed in SHA256SUMS beside it", async () => {
    const dir = mkdtempSync(join(tmpdir(), "dusk-release-blocks-"));
    dirs.push(dir);
    const exe = randomBytes(300_000);
    writeFileSync(join(dir, "DuskBot-1.2.3-setup.exe"), exe);
    writeFileSync(join(dir, "DuskBot-1.2.3-arm64.zip"), randomBytes(100_000));
    writeFileSync(join(dir, "DuskBot-1.2.3-arm64.dmg"), "dmg");
    expect(await writeBlockMaps(dir, "1.2.3")).toEqual(["DuskBot-1.2.3-arm64.zip.blocks", "DuskBot-1.2.3-setup.exe.blocks"]);
    const sums = sha256sums(dir);
    const exeSum = assetIn(sums, "DuskBot-1.2.3-setup.exe")?.sha256;
    expect(assetIn(sums, "DuskBot-1.2.3-setup.exe.blocks")).not.toBeNull();
    expect(assetIn(sums, "DuskBot-1.2.3-arm64.dmg.blocks")).toBeNull();
    const map = parseMap(readFileSync(join(dir, "DuskBot-1.2.3-setup.exe.blocks"), "utf8"), exeSum);
    expect(map?.size).toBe(exe.length);
  });

  it("are part of every release's file set, one per update file", () => {
    const maps = releaseAssets("1.2.3").filter(a => a.kind === "blocks").map(a => a.name);
    expect(maps).toEqual(["DuskBot-1.2.3-arm64.zip.blocks", "DuskBot-1.2.3-x64.zip.blocks", "DuskBot-1.2.3-setup.exe.blocks", "DuskBot-1.2.3-x86_64.AppImage.blocks"]);
    expect(checkAssets("1.2.3", releaseAssets("1.2.3").map(a => a.name).filter(n => !n.endsWith(".blocks"))).missing.map(a => a.name)).toEqual(maps);
  });
});
