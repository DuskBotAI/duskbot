import { mkdtempSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, it, vi } from "vitest";
import { removeTempDir } from "./testing/cleanup.ts";

vi.mock("node:crypto", async original => {
  const actual = await original<typeof import("node:crypto")>();
  return { ...actual, scrypt: vi.fn(actual.scrypt), timingSafeEqual: vi.fn(actual.timingSafeEqual) };
});
import { scrypt, timingSafeEqual } from "node:crypto";
import { PasswordStore, passwordProblem } from "./passwords.ts";
import { SessionRegistry } from "./sessions.ts";
import { excludedWorkspaceAuthPath } from "./workspace-backup-policy.ts";

const homes: string[] = [];
const fixture = () => { const dir = mkdtempSync(join(tmpdir(), "dusk-password-")); homes.push(dir); return { dir, store: new PasswordStore(dir) }; };
const password = "a long test password";
afterEach(async () => { vi.clearAllMocks(); await Promise.all(homes.splice(0).map(removeTempDir)); });

it("keeps salted hashes private, survives reopening, and does not export credentials with the workspace", async () => {
  const { dir, store } = fixture();
  expect(store.enabled()).toBe(false);
  await store.set("OWNER@example.test", password);
  await store.set("member@example.test", password);
  expect(store.enabled()).toBe(true);
  const records = readdirSync(join(dir, "passwords")).map(name => {
    const file = join(dir, "passwords", name);
    if (process.platform !== "win32") expect(statSync(file).mode & 0o777).toBe(0o600);
    const raw = readFileSync(file, "utf8");
    expect(raw).not.toContain(password); expect(raw).not.toContain("example.test");
    expect(excludedWorkspaceAuthPath(`passwords/${name}`)).toBe(true);
    return JSON.parse(raw);
  });
  expect(records[0].salt).not.toBe(records[1].salt);
  expect(records[0].hash).not.toBe(records[1].hash);
  expect(records[0].salt).toHaveLength(32); expect(records[0].hash).toHaveLength(128);
  expect(await new PasswordStore(dir).verify("owner@example.test", password)).toBe(store.version("owner@example.test"));
});

it("uses the same hash work and constant-time comparison for wrong, unknown and malformed credentials", async () => {
  const { store } = fixture(); await store.set("owner@example.test", password);
  for (const [email, secret] of [["owner@example.test", "a wrong test password"], ["unknown@example.test", password], ["not-an-email", "short"], ["owner@example.test", "x".repeat(1025)]]) {
    vi.mocked(scrypt).mockClear(); vi.mocked(timingSafeEqual).mockClear();
    expect(await store.verify(email!, secret!)).toBeNull();
    expect(scrypt).toHaveBeenCalledExactlyOnceWith(expect.any(String), expect.any(Buffer), 64, expect.objectContaining({ N: 32768, r: 8, p: 1 }), expect.any(Function));
    expect(timingSafeEqual).toHaveBeenCalledTimes(1);
  }
});

it("accepts spaces and long passwords up to 1 KB; refuses short or oversized input and malformed storage", async () => {
  const { store, dir } = fixture();
  expect(passwordProblem("x".repeat(1024))).toBeNull();
  expect(passwordProblem("é".repeat(512))).toBeNull();
  expect(passwordProblem("é".repeat(513))).not.toBeNull();
  await expect(store.set("@example.test", password)).rejects.toThrow("individual");
  await expect(store.set("owner@example.test", "short")).rejects.toThrow("12");
  await store.set("owner@example.test", " " + password + " ");
  expect(await store.verify("owner@example.test", password)).toBeNull();
  const file = join(dir, "passwords", readdirSync(join(dir, "passwords"))[0]!);
  writeFileSync(file, "{}");
  await expect(store.verify("owner@example.test", password)).rejects.toThrow("storage");
});

it("reset revokes all account sessions and stream tickets, including email-code sessions, but keeps independent pairings", async () => {
  const { store, dir } = fixture();
  await store.set("owner@example.test", password);
  const sessions = new SessionRegistry({ file: join(dir, "sessions.json"), emailScopes: () => ["admin", "client"], passwordVersion: email => store.version(email) });
  try {
    const first = sessions.issue({ email: "owner@example.test", scopes: ["admin", "client"], label: "password browser" });
    const second = sessions.issue({ email: "owner@example.test", userId: "email-account", scopes: ["admin", "client"], label: "email browser" });
    const paired = sessions.issue({ scopes: ["admin", "client"], label: "independent device" });
    const ended: string[] = []; sessions.onSessionRevoked(id => ended.push(id));
    await store.set("owner@example.test", "the replacement password");
    expect(sessions.authenticate(first.token)).toBeNull();
    expect(sessions.authenticate(second.token)).toBeNull();
    expect(ended).toEqual(expect.arrayContaining([first.session.id, second.session.id]));
    expect(sessions.authenticate(paired.token)).not.toBeNull();
    expect(await store.verify("owner@example.test", password)).toBeNull();
    expect(await store.verify("owner@example.test", "the replacement password")).not.toBeNull();
  } finally { sessions.close(); }
});

it("removing a credential invalidates its sessions even if membership is restored before their next check", async () => {
  const { store, dir } = fixture();
  await store.set("owner@example.test", password);
  const sessions = new SessionRegistry({ file: join(dir, "sessions.json"), emailScopes: () => ["admin", "client"], passwordVersion: email => store.version(email) });
  try {
    const first = sessions.issue({ email: "owner@example.test", scopes: ["admin", "client"], label: "Fixture browser" });
    store.remove("owner@example.test");
    expect(sessions.authenticate(first.token)).toBeNull();
    expect(store.enabled()).toBe(false);
  } finally { sessions.close(); }
});
