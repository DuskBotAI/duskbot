import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { LoginStore } from "./login-store.ts";
import { fileSavedSecretsKey, SavedSecretStore } from "./saved-secrets.ts";
import { botsForDestination, exportVaultCopy } from "./vault-copy.ts";

const dirs: string[] = [];
afterEach(() => { for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true }); });

function scratch() {
  const dir = mkdtempSync(join(tmpdir(), "dusk-vault-copy-"));
  dirs.push(dir);
  return dir;
}

describe("botsForDestination", () => {
  it("keeps matching bots, else every bot on the destination", () => {
    const dest = new Set(["quill", "pepper"]);
    expect(botsForDestination("all", dest)).toBe("all");
    expect(botsForDestination(["pepper", "ember"], dest)).toEqual(["pepper"]);
    expect([...(botsForDestination(["ember"], dest) as string[])].sort()).toEqual(["pepper", "quill"]);
    expect(botsForDestination(["ember"], new Set())).toEqual([]);
  });
});

describe("exportVaultCopy", () => {
  it("hands chosen logins and secrets with their values, and 1Password when asked", () => {
    const dataDir = scratch();
    const logins = new LoginStore({ dataDir });
    const login = logins.create({
      site: "example.test", hosts: ["example.test"], exactHost: false, username: "alice",
      password: "fake-password", totp: null, source: "settings", bots: ["bot-a"],
    });
    logins.setOnePasswordToken("ops_fake-export-token");
    const secrets = new SavedSecretStore({ dataDir, key: fileSavedSecretsKey(dataDir) });
    const saved = secrets.save({ label: "Notion key", botId: "bot-a", value: "fake-notion" });

    const exported = exportVaultCopy({ logins, secrets }, {
      logins: [login.id], secrets: [saved.id], onePassword: true,
    });
    expect(exported).toMatchObject({
      logins: [expect.objectContaining({ site: "example.test", username: "alice", password: "fake-password", bots: ["bot-a"] })],
      secrets: [{ label: "Notion key", bots: ["bot-a"], value: "fake-notion" }],
      onePassword: { token: "ops_fake-export-token", grants: expect.any(Object) },
    });
  });

  it("skips unknown ids and refuses 1Password when it is not connected", () => {
    const dataDir = scratch();
    const logins = new LoginStore({ dataDir });
    const secrets = new SavedSecretStore({ dataDir, key: fileSavedSecretsKey(dataDir) });
    expect(exportVaultCopy({ logins, secrets }, { logins: ["missing"], secrets: ["00000000-0000-4000-8000-000000000000"] }))
      .toEqual({ logins: [], secrets: [], onePassword: null });
    expect(exportVaultCopy({ logins, secrets }, { onePassword: true })).toEqual({ error: "1Password is not connected on this place." });
  });
});
