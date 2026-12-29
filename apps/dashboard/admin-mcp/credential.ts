import { spawnSync } from "node:child_process";
import { chmodSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";

/** `origin`: the only service the token is ever sent to */
export interface Credential { origin: string; token: string; expiresAt: number; grantId: string; email: string }
export interface CredentialStore { where: string; read(): Credential | null; write(credential: Credential): void; clear(): void }

function parse(text: string): Credential | null {
  try {
    const value = JSON.parse(text) as Partial<Credential>;
    return typeof value.origin === "string" && typeof value.token === "string" && /^oma_[A-Za-z0-9_-]{43}$/.test(value.token) && typeof value.expiresAt === "number" && typeof value.grantId === "string" && typeof value.email === "string" ? value as Credential : null;
  } catch { return null; }
}

export function fileStore(path: string): CredentialStore {
  return {
    where: path,
    read() {
      try { return parse(readFileSync(path, "utf8")); } catch (error) { if ((error as NodeJS.ErrnoException).code === "ENOENT") return null; throw error; }
    },
    write(credential) {
      mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
      const next = `${path}.${process.pid}.tmp`;
      writeFileSync(next, JSON.stringify(credential), { mode: 0o600 });
      chmodSync(next, 0o600);
      renameSync(next, path);
    },
    clear() { rmSync(path, { force: true }); },
  };
}

const SERVICE = "dusk admin mcp", NOT_FOUND = 44;
/** the macOS login keychain, or the one named. the value goes in on stdin as hex: an argument would show in the process list */
export function keychainStore(account: string, keychain?: string): CredentialStore {
  const quoted = (value: string) => `"${value.replace(/["\\]/g, "\\$&")}"`;
  const security = (args: string[], input?: string) => spawnSync("/usr/bin/security", args, { encoding: "utf8", input, timeout: 15_000 });
  const failed = (what: string) => new Error(`The macOS Keychain could not ${what} the admin access. Is it unlocked?`);
  const tail = keychain ? [keychain] : [];
  return {
    where: "macOS Keychain",
    read() {
      const found = security(["find-generic-password", "-s", SERVICE, "-a", account, "-w", ...tail]);
      if (found.status === NOT_FOUND) return null;
      if (found.status !== 0) throw failed("read");
      return parse(found.stdout.trim());
    },
    write(credential) {
      const hex = Buffer.from(JSON.stringify(credential)).toString("hex");
      security(["-i"], `add-generic-password -U -s ${quoted(SERVICE)} -a ${quoted(account)} -X ${hex}${keychain ? ` ${quoted(keychain)}` : ""}\n`);
      if (this.read()?.token !== credential.token) throw failed("save");
    },
    clear() {
      const gone = security(["delete-generic-password", "-s", SERVICE, "-a", account, ...tail]);
      if (gone.status !== 0 && gone.status !== NOT_FOUND) throw failed("remove");
    },
  };
}

export const defaultStore = (environment: string): CredentialStore => process.platform === "darwin" ? keychainStore(environment)
  : fileStore(join(homedir(), ".config", "duskbot", `admin-mcp-${environment}.json`));
