import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from "node:crypto";
import { mkdirSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { normalizeAccountEmail } from "../electron/control-plane-client.mjs";
import { writeFileAtomic } from "./atomic.ts";

const recordSchema = z.object({
  version: z.string().uuid(),
  salt: z.string().regex(/^[a-f0-9]{32}$/),
  hash: z.string().regex(/^[a-f0-9]{128}$/),
}).strict();
const dummy = { version: "", salt: "00".repeat(16), hash: "00".repeat(64) };
const parameters = { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

export function passwordProblem(password: string): string | null {
  if ([...password].length < 12) return "use at least 12 characters";
  if (Buffer.byteLength(password, "utf8") > 1024) return "use a password no longer than 1 KB";
  return null;
}

function derive(password: string, salt: string): Promise<Buffer> {
  return new Promise((resolve, reject) => scrypt(password, Buffer.from(salt, "hex"), 64, parameters,
    (error, hash) => error ? reject(error) : resolve(hash)));
}

/** Server-local credentials: only the CLI writes them, with owner-only permissions. */
export class PasswordStore {
  private readonly directory: string;
  constructor(dataDir: string) { this.directory = join(dataDir, "passwords"); }

  private file(email: string): string {
    return join(this.directory, `${createHash("sha256").update(normalizeAccountEmail(email)).digest("hex")}.json`);
  }

  private read(email: string): z.infer<typeof recordSchema> | undefined {
    try { return recordSchema.parse(JSON.parse(readFileSync(this.file(email), "utf8"))); }
    catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
      throw new Error("Could not read local password storage.");
    }
  }

  enabled(): boolean {
    try { return readdirSync(this.directory).some(name => /^[a-f0-9]{64}\.json$/.test(name)); }
    catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return false;
      throw new Error("Could not read local password storage.");
    }
  }

  remove(email: string): void { rmSync(this.file(email), { force: true }); }

  version(email: string): string | undefined { return this.read(email)?.version; }

  async set(email: string, password: string): Promise<void> {
    if (!normalizeAccountEmail(email)) throw new Error("give an individual email address for a password");
    const problem = passwordProblem(password);
    if (problem) throw new Error(problem);
    const salt = randomBytes(16).toString("hex");
    const hash = (await derive(password, salt)).toString("hex");
    mkdirSync(this.directory, { recursive: true, mode: 0o700 });
    writeFileAtomic(this.file(email), JSON.stringify({ version: randomUUID(), salt, hash }) + "\n", { mode: 0o600 });
  }

  async verify(email: string, password: string): Promise<string | null> {
    const record = this.read(email);
    const held = record ?? dummy;
    const valid = !passwordProblem(password);
    // Unknown addresses and invalid passwords still pay the same scrypt and constant-time comparison cost.
    const hash = await derive(valid ? password : "invalid password", held.salt);
    const matches = timingSafeEqual(hash, Buffer.from(held.hash, "hex"));
    return matches && valid && record && this.version(email) === record.version ? record.version : null;
  }
}
