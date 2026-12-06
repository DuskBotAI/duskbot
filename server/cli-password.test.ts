import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, it, vi } from "vitest";
import { parseArgs, runAccess, type CliOptions } from "./cli.ts";
import { PasswordStore } from "./passwords.ts";
import { removeTempDir } from "./testing/cleanup.ts";
const homes: string[] = [];
afterEach(async () => { vi.unstubAllEnvs(); await Promise.all(homes.splice(0).map(removeTempDir)); });
const setup = () => {
  const home = mkdtempSync(join(tmpdir(), "dusk-password-cli-")); homes.push(home);
  const base = parseArgs(["access", "add", "owner@example.test", "--data-dir", home]) as CliOptions;
  const io = { log: vi.fn(), error: vi.fn(), ask: vi.fn() };
  return { home, base, io, store: new PasswordStore(home) };
};
it("parses password commands without accepting a password as an argument", () => {
  expect(parseArgs(["access", "add", "owner@example.test", "--password"])).toMatchObject({ password: true });
  expect(parseArgs(["access", "password", "owner@example.test"])).toMatchObject({ accessAction: "password" });
  expect(parseArgs(["access", "list", "--password"])).toHaveProperty("error");
  expect(parseArgs(["access", "password", "owner@example.test", "secret"])).toHaveProperty("error");
});
it("uses hidden confirmation, preserves roles on reset and does not log the secret", async () => {
  const { home, base, io, store } = setup();
  const secret = vi.fn().mockResolvedValue("a fixture password");
  expect(await runAccess({ ...base, password: true, chatOnly: true }, io, secret)).toBe(0);
  expect(secret).toHaveBeenCalledTimes(2); expect(io.ask).not.toHaveBeenCalled();
  const before = JSON.parse(readFileSync(join(home, "config.json"), "utf8"));
  expect(before.signIn.members).toEqual(["owner@example.test"]);
  expect(await store.verify("owner@example.test", "a fixture password")).not.toBeNull();
  secret.mockResolvedValue("the replacement password");
  expect(await runAccess({ ...base, accessAction: "password" }, io, secret)).toBe(0);
  expect(JSON.parse(readFileSync(join(home, "config.json"), "utf8"))).toEqual(before);
  expect(await store.verify("owner@example.test", "a fixture password")).toBeNull();
  expect(JSON.stringify(io.log.mock.calls)).not.toContain("fixture password");
});
it("cancel, mismatch and short input do not create credentials or grant access", async () => {
  for (const secret of [vi.fn().mockRejectedValue(new Error("cancelled")), vi.fn().mockResolvedValue("short"), vi.fn().mockResolvedValueOnce("a fixture password").mockResolvedValueOnce("a different password")]) {
    const { base, io, store } = setup();
    expect(await runAccess({ ...base, password: true }, io, secret)).toBe(1);
    expect(store.enabled()).toBe(false);
  }
});
it("reset requires an allowed individual address and honors environment roles", async () => {
  const { base, io, store } = setup(); const secret = vi.fn().mockResolvedValue("a fixture password");
  expect(await runAccess({ ...base, accessAction: "password" }, io, secret)).toBe(1);
  expect(secret).not.toHaveBeenCalled();
  expect(await runAccess({ ...base, email: "@example.test", password: true }, io, secret)).toBe(2);
  vi.stubEnv("DUSK_SIGNIN_MEMBER_EMAILS", "@example.test");
  expect(await runAccess({ ...base, accessAction: "password" }, io, secret)).toBe(0);
  expect(store.enabled()).toBe(true);
});

it("removing an individual removes their password before access can be added again", async () => {
  const { base, io, store } = setup();
  expect(await runAccess({ ...base, password: true }, io, vi.fn().mockResolvedValue("a fixture password"))).toBe(0);
  expect(await runAccess({ ...base, accessAction: "remove" }, io)).toBe(0);
  expect(store.enabled()).toBe(false);
  expect(await runAccess(base, io)).toBe(0);
  expect(await store.verify("owner@example.test", "a fixture password")).toBeNull();
});
