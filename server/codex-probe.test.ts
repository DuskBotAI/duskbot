import { chmodSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { codexProbeEnv, probeCodexModels, probeCodexVersion, versionFromUserAgent } from "./codex-probe.ts";
import { removeTempDir } from "./testing/cleanup.ts";

const dir = mkdtempSync(join(tmpdir(), "codex-probe-"));
afterAll(() => removeTempDir(dir));

/** A stand-in codex: `--version` prints `version`; `app-server` answers per `mode`. */
function cli(name: string, version: string, mode: "ok" | "error" | "exit" | "hang" | "empty" = "ok"): string {
  const path = join(dir, name);
  writeFileSync(path, `#!/usr/bin/env node
if (process.argv[2] === "--version") { ${version === "exit" ? "process.exit(3);" : version === "hang" ? "setInterval(() => {}, 1000);" : `console.log("codex-cli ${version}"); process.exit(0);`} }
else {
  const mode = ${JSON.stringify(mode)};
  if (mode === "exit") process.exit(101);
  let buf = "";
  process.stdin.on("data", (c) => { buf += c; let i; while ((i = buf.indexOf("\\n")) >= 0) { const m = JSON.parse(buf.slice(0, i)); buf = buf.slice(i + 1);
    if (m.id === undefined || mode === "hang") continue;
    const out = (o) => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: m.id, ...o }) + "\\n");
    if (m.method === "initialize") out({ result: { userAgent: "duskbot/${version} (x)" } });
    else if (mode === "error") out({ error: { code: -32000, message: "not signed in" } });
    else if (mode === "empty") out({ result: { data: [], nextCursor: null } });
    else if (m.params.cursor === null) out({ result: { data: [{ id: "gpt-6.3-astra" }, { id: "gpt-hidden", hidden: true }], nextCursor: "p2" } });
    else out({ result: { data: [{ id: "gpt-6.2-sol" }], nextCursor: null } });
  } });
}
`);
  chmodSync(path, 0o755);
  return path;
}

describe.skipIf(process.platform === "win32")("probing a Codex build", () => {
  const env = codexProbeEnv();

  it("reads the version, and calls a build broken that names another one or exits non-zero", async () => {
    await expect(probeCodexVersion(cli("good", "0.177.3"), "0.177.3", env)).resolves.toEqual({ kind: "ok", value: "0.177.3" });
    await expect(probeCodexVersion(cli("other", "0.177.2"), "0.177.3", env)).resolves.toMatchObject({ kind: "broken", why: "reports 0.177.2, not 0.177.3" });
    await expect(probeCodexVersion(cli("dies", "exit"), "0.177.3", env)).resolves.toMatchObject({ kind: "broken" });
    await expect(probeCodexVersion(join(dir, "missing"), "0.177.3", env)).resolves.toMatchObject({ kind: "broken" });
  });

  it("calls a timeout inconclusive, not broken", async () => {
    await expect(probeCodexVersion(cli("slow", "hang"), "0.177.3", env, 300)).resolves.toMatchObject({ kind: "inconclusive" });
  });

  it("lists every page of visible models through the driver's handshake", async () => {
    await expect(probeCodexModels(cli("lists", "0.177.3"), env)).resolves.toEqual({ kind: "ok", value: ["gpt-6.3-astra", "gpt-6.2-sol"] });
  });

  it("calls a crash broken, and an error answer, an empty list or a timeout inconclusive", async () => {
    await expect(probeCodexModels(cli("crash", "0.177.3", "exit"), env)).resolves.toMatchObject({ kind: "broken" });
    await expect(probeCodexModels(cli("signedout", "0.177.3", "error"), env)).resolves.toMatchObject({ kind: "inconclusive", why: "answered an error: not signed in" });
    await expect(probeCodexModels(cli("empty", "0.177.3", "empty"), env)).resolves.toMatchObject({ kind: "inconclusive" });
    await expect(probeCodexModels(cli("mute", "0.177.3", "hang"), env, 300)).resolves.toMatchObject({ kind: "inconclusive" });
  });
});

describe("what a probe is given", () => {
  it("keeps where Codex lives and how it reaches the network, and no key or token", () => {
    const env = codexProbeEnv({ HOME: "/home/x", CODEX_HOME: "/home/x/.codex", HTTPS_PROXY: "http://p:1", OPENAI_API_KEY: "sk-1", DUSK_ACCOUNT_TOKEN: "t", GITHUB_TOKEN: "g", npm_config_registry: "r" });
    expect(Object.keys(env).sort()).toEqual(["CODEX_HOME", "HOME", "HTTPS_PROXY", "PATH"]);
  });

  it("reads the CLI's version from initialize", () => {
    expect(versionFromUserAgent({ userAgent: "duskbot/0.177.3 (Mac OS 27.2.0; arm64) unknown (duskbot; 1)" })).toBe("0.177.3");
    expect(versionFromUserAgent({ userAgent: "weird" })).toBeNull();
    expect(versionFromUserAgent(undefined)).toBeNull();
  });
});
