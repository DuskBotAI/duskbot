import { createHash, createPublicKey, generateKeyPairSync } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { signRelease } from "../apps/cloud-service/src/release-signing.ts";
import { signPolicy } from "../apps/cloud-service/src/update-policy.ts";
import { compareVersions, SOURCES, syncSiteRelease } from "./site-release-files.ts";

const { privateKey } = generateKeyPairSync("ed25519");
const signing = `test-rel:${privateKey.export({ format: "der", type: "pkcs8" }).toString("base64url")}`;
const keys = [{ kid: "test-rel", x: createPublicKey(privateKey).export({ format: "jwk" }).x! }];
const { privateKey: otherKey } = generateKeyPairSync("ed25519");
const forger = `test-rel:${otherKey.export({ format: "der", type: "pkcs8" }).toString("base64url")}`;

const sha = (text: string) => createHash("sha256").update(text).digest("hex");
const sumsOf = (version: string) => `${sha(version)}  DuskBot-${version}-arm64.zip\n`;
const manifest = (version: string, key = signing) => {
  const sums = sumsOf(version);
  return `${JSON.stringify({ v: 1, version, sha256sums: sha(sums), signature: signRelease({ kind: "desktop", name: "dusk bot", version, sha256: sha(sums), signedAt: 1 }, key) }, null, 2)}\n`;
};
const policy = (serial: number) => `${JSON.stringify(signPolicy({ serial, floor: null, blocked: [] }, signing))}\n`;

function site(version: string, serial: number) {
  const dir = mkdtempSync(join(tmpdir(), "site-release-")), rel = join(dir, "public", "landing", "releases");
  mkdirSync(join(rel, version), { recursive: true });
  writeFileSync(join(rel, "latest.json"), manifest(version));
  writeFileSync(join(rel, version, "SHA256SUMS"), sumsOf(version));
  writeFileSync(join(rel, "update-policy.json"), policy(serial));
  writeFileSync(join(dir, "releases.json"), `${JSON.stringify({ version, date: "2026-11-29", files: { "mac-arm64": "DuskBot.dmg", windows: "DuskBot-setup.exe" }, sizes: { "mac-arm64": 1, windows: 2 } }, null, 2)}\n`);
  return { dir, rel, latest: () => JSON.parse(readFileSync(join(rel, "latest.json"), "utf8")).version as string, releases: () => JSON.parse(readFileSync(join(dir, "releases.json"), "utf8")) };
}

const web = (pages: Record<string, string>) => {
  const asked: string[] = [];
  return { asked, fetchImpl: async (url: string) => { asked.push(url); const body = pages[url]; return { ok: body !== undefined, status: body === undefined ? 404 : 200, text: async () => body ?? "" }; } };
};
const ghRelease = (version: string) => JSON.stringify({ published_at: "2026-12-04T14:07:32Z", assets: [{ name: "DuskBot.dmg", size: 177468275 }, { name: "DuskBot-setup.exe", size: 235301400 }, { name: `DuskBot-${version}-arm64.zip`, size: 9 }] });

describe("the site's release files before a deploy", () => {
  it("moves a checkout left on an old release up to the newest signed one, with its sums, sizes and policy", async () => {
    const s = site("0.2.37", 25);
    const { fetchImpl } = web({
      [`${SOURCES.site}/latest.json`]: manifest("0.2.37"),
      [`${SOURCES.downloads}/latest/download/latest.json`]: manifest("0.2.42"),
      [`${SOURCES.downloads}/download/v0.2.42/SHA256SUMS`]: sumsOf("0.2.42"),
      [`${SOURCES.api}/v0.2.42`]: ghRelease("0.2.42"),
      [`${SOURCES.site}/update-policy.json`]: policy(42),
    });
    const changed = await syncSiteRelease({ siteDir: s.dir, fetchImpl, keys, log: () => {} });
    expect(s.latest()).toBe("0.2.42");
    expect(readFileSync(join(s.rel, "0.2.42", "SHA256SUMS"), "utf8")).toBe(sumsOf("0.2.42"));
    expect(s.releases()).toMatchObject({ version: "0.2.42", date: "2026-12-04", sizes: { "mac-arm64": 177468275, windows: 235301400 } });
    expect(JSON.parse(JSON.parse(readFileSync(join(s.rel, "update-policy.json"), "utf8")).body).serial).toBe(42);
    expect(changed).toHaveLength(4);
  });

  it("keeps a checkout that is ahead of what is live, as publishing a release is", async () => {
    const s = site("0.2.43", 44);
    const { fetchImpl } = web({ [`${SOURCES.site}/latest.json`]: manifest("0.2.42"), [`${SOURCES.site}/update-policy.json`]: policy(42) });
    expect(await syncSiteRelease({ siteDir: s.dir, fetchImpl, keys, log: () => {} })).toEqual([]);
    expect(s.latest()).toBe("0.2.43");
    expect(JSON.parse(JSON.parse(readFileSync(join(s.rel, "update-policy.json"), "utf8")).body).serial).toBe(44);
  });

  it("keeps the newer model list, whichever side has it, and never one the apps would not read", async () => {
    const list = (updatedAt: string, id: string) => `${JSON.stringify({ schema: 1, updatedAt, engines: { claude: { models: [{ id, label: id, add: true }] } } })}\n`;
    const old = list("2026-12-12T12:00:00.000Z", "model-a"), fresh = list("2026-12-28T18:00:00.000Z", "model-b");
    const after = async (here: string | null, live: string) => {
      const s = site("0.2.43", 44); if (here !== null) writeFileSync(join(s.rel, "models.json"), here);
      const { fetchImpl } = web({ [`${SOURCES.site}/latest.json`]: manifest("0.2.43"), [`${SOURCES.site}/models.json?base`]: live });
      const changed = await syncSiteRelease({ siteDir: s.dir, fetchImpl, keys, log: () => {} });
      return { changed, text: existsSync(join(s.rel, "models.json")) ? readFileSync(join(s.rel, "models.json"), "utf8") : null };
    };
    expect(await after(old, fresh)).toEqual({ changed: ["models.json 2026-12-12T12:00:00.000Z -> 2026-12-28T18:00:00.000Z"], text: fresh });
    expect(await after(fresh, old)).toEqual({ changed: [], text: fresh });
    expect(await after(null, fresh)).toMatchObject({ text: fresh });
    for (const bad of ["<html>", "{}", JSON.stringify({ schema: 2, updatedAt: "2027-01-01T00:00:00.000Z", engines: {} })]) expect(await after(old, bad)).toEqual({ changed: [], text: old });
  });

  it("never takes a newer version no pinned key signed", async () => {
    const s = site("0.2.37", 25);
    const { fetchImpl } = web({ [`${SOURCES.site}/latest.json`]: manifest("0.2.37"), [`${SOURCES.downloads}/latest/download/latest.json`]: manifest("9.9.9", forger) });
    expect(await syncSiteRelease({ siteDir: s.dir, fetchImpl, keys, log: () => {} })).toEqual([]);
    expect(s.latest()).toBe("0.2.37");
  });

  it("refuses sums that do not match the signed manifest", async () => {
    const s = site("0.2.37", 25);
    const { fetchImpl } = web({ [`${SOURCES.site}/latest.json`]: manifest("0.2.42"), [`${SOURCES.site}/0.2.42/SHA256SUMS`]: sumsOf("0.2.41") });
    await expect(syncSiteRelease({ siteDir: s.dir, fetchImpl, keys, log: () => {} })).rejects.toThrow(/no SHA256SUMS for 0\.2\.42/);
    expect(existsSync(join(s.rel, "0.2.42", "SHA256SUMS"))).toBe(false);
  });

  it("stops the deploy when nothing says which release is newest", async () => {
    const s = site("0.2.37", 25);
    await expect(syncSiteRelease({ siteDir: s.dir, fetchImpl: web({}).fetchImpl, keys, log: () => {} })).rejects.toThrow(/DUSK_RELEASE_SYNC=0/);
  });

  it("orders versions by number, not text", () => {
    expect(compareVersions("0.2.10", "0.2.9")).toBeGreaterThan(0);
    expect(compareVersions("0.3.0", "0.2.42")).toBeGreaterThan(0);
    expect(compareVersions("0.2.42", "0.2.42")).toBe(0);
  });
});
