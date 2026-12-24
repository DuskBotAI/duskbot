import { describe, expect, it } from "vitest";

import { openCodeCommand, type OpenCodePickDeps } from "./opencode-pick.ts";
import { OPENCODE_STANDALONE } from "./opencode-release.ts";

const PINNED = "/data/tools/standalone/opencode/bin/opencode";
const deps = (version: string | null, own: string | null = PINNED, found: string | undefined = "/usr/local/bin/opencode", installed: string | null = null, pinnedVersion: string | null = OPENCODE_STANDALONE.version): OpenCodePickDeps =>
  ({ own: () => own, found: () => found, version: async (program) => (program === found ? version : pinnedVersion), install: async () => installed });

describe("which OpenCode a turn runs", () => {
  it("runs the app's pinned build when the copy on PATH is older, since OpenCode Go refuses an old one's requests", async () => {
    expect(await openCodeCommand("opencode", "/usr/local/bin", deps("1.2.0"))).toEqual({ command: "/data/tools/standalone/opencode/bin/opencode", env: OPENCODE_STANDALONE.runEnv });
    expect((await openCodeCommand("opencode", undefined, deps(null))).command, "a copy that gives no version").toBe("/data/tools/standalone/opencode/bin/opencode");
  });

  it("installs the pinned build for an outdated copy when the app has none here yet, so a Go turn still gets an answer", async () => {
    let installs = 0;
    const pick = { ...deps("1.2.0", null, "/usr/bin/opencode"), install: async () => { installs++; return "/data/tools/standalone/opencode/bin/opencode"; } };
    expect(await openCodeCommand("opencode", undefined, pick)).toEqual({ command: "/data/tools/standalone/opencode/bin/opencode", env: OPENCODE_STANDALONE.runEnv });
    expect(installs).toBe(1);
    expect(await openCodeCommand("opencode", undefined, { ...deps("9.0.0", null), install: async () => { installs++; return null; } }), "a new enough copy installs nothing").toEqual({ command: "opencode" });
    expect(installs).toBe(1);
    expect(await openCodeCommand("opencode", undefined, { ...deps(null, null), install: async () => { installs++; return "/x"; } }), "a copy that gives no version downloads nothing").toEqual({ command: "opencode" });
    expect(installs).toBe(1);
  });

  it("keeps the person's copy when the pinned build will not start here (a Windows spawn refusal fails every turn in milliseconds)", async () => {
    expect(await openCodeCommand("opencode", undefined, deps("1.2.0", PINNED, "C:\\Users\\a\\bin\\opencode.exe", null, null))).toEqual({ command: "opencode" });
    const fresh = { ...deps("1.2.0", null, "C:\\Users\\a\\bin\\opencode.exe", null, null), install: async () => PINNED };
    expect(await openCodeCommand("opencode", undefined, fresh), "a build just installed that will not start").toEqual({ command: "opencode" });
  });

  it("keeps the person's copy when it is as new or newer, a path they typed, or when the pinned build cannot be installed", async () => {
    expect(await openCodeCommand("opencode", undefined, deps(`opencode ${OPENCODE_STANDALONE.version}`))).toEqual({ command: "opencode" });
    expect(await openCodeCommand("opencode", undefined, deps("9.0.0"))).toEqual({ command: "opencode" });
    expect(await openCodeCommand("/opt/opencode/bin/opencode", undefined, deps("1.0.0"))).toEqual({ command: "/opt/opencode/bin/opencode" });
    expect(await openCodeCommand("opencode", undefined, deps("1.0.0", null))).toEqual({ command: "opencode" });
    expect(await openCodeCommand("opencode", undefined, { ...deps("1.0.0"), found: () => undefined }), "nothing on PATH but the app's own").toEqual({ command: "opencode" });
  });
});
