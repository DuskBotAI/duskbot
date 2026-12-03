import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { allowedScopes, parseAllowList } from "./account-signin.ts";
import { appendAdminAction, flushAdminActivity, sharedSignIn } from "./admin-activity.ts";
import { bindDecisionRetention, decisionRetentionDays } from "./decision-log.ts";
import { writeFileAtomic } from "./atomic.ts";
import { defaultSetupIo } from "./cli-prompts.ts";
import { PasswordStore, passwordProblem } from "./passwords.ts";
import { defaultIo, type CliIo, type CliOptions } from "./cli.ts";

const message = (error: unknown) => error instanceof Error ? error.message : String(error);

/** Edits the sign-in allow-list in config.json, server live or stopped (read per request); DUSK_SIGNIN_EMAILS wins when set. */
export async function runAccess(options: CliOptions, io: CliIo = defaultIo(), secret: (question: string) => Promise<string> = (question) => defaultSetupIo().secret(question)): Promise<number> {
  const file = join(options.dataDir, "config.json");
  let raw: Record<string, unknown> = {};
  if (existsSync(file)) {
    try {
      const parsed: unknown = JSON.parse(readFileSync(file, "utf8"));
      if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) throw new Error("not an object");
      raw = Object.fromEntries(Object.entries(parsed));
    } catch (error) {
      io.error(`${file} could not be read (${message(error)}); fix it before changing who can sign in`);
      return 1;
    }
  }
  const current = typeof raw.signIn === "object" && raw.signIn !== null ? Object(raw.signIn) : {};
  const list = (value: unknown) => parseAllowList(Array.isArray(value) ? value.map(String).join(",") : "");
  const admins = list(Reflect.get(current, "admins"));
  const members = list(Reflect.get(current, "members"));
  const overridden = process.env.DUSK_SIGNIN_EMAILS !== undefined || process.env.DUSK_SIGNIN_MEMBER_EMAILS !== undefined;
  const write = async (next: { admins: string[]; members: string[] }) => {
    mkdirSync(options.dataDir, { recursive: true, mode: 0o700 });
    writeFileAtomic(file, `${JSON.stringify({ ...raw, signIn: next }, null, 2)}\n`, { mode: 0o600 });
    if (!sharedSignIn({ admins, members }) && !sharedSignIn(next)) return;
    const decisions = raw.decisions && typeof raw.decisions === "object" ? (raw.decisions as { retentionDays?: unknown }).retentionDays : undefined;
    bindDecisionRetention(() => decisionRetentionDays(typeof decisions === "number" ? decisions : undefined));
    const changed = (["admins", "members"] as const).filter((key) => next[key].join(",") !== (key === "admins" ? admins : members).join(","));
    appendAdminAction(options.dataDir, {
      category: "people", action: "people.update", target: { kind: "settings" }, actor: { kind: "cli" },
      changed: changed.map((key) => `signIn.${key}`),
      before: Object.fromEntries(changed.map((key) => [`signIn.${key}`, key === "admins" ? admins : members])),
      after: Object.fromEntries(changed.map((key) => [`signIn.${key}`, next[key]])),
    });
    await flushAdminActivity(options.dataDir);
  };
  if (options.accessAction === "list") {
    if (!admins.length && !members.length) {
      io.log("nobody can sign in with an email yet; pairing codes only. Add someone with: duskbot access add you@example.com");
      return 0;
    }
    for (const entry of admins) io.log(`${entry.padEnd(40)} full access`);
    for (const entry of members) io.log(`${entry.padEnd(40)} chat and approvals`);
    if (overridden) io.log("(DUSK_SIGNIN_EMAILS / DUSK_SIGNIN_MEMBER_EMAILS are set in the environment and win over this list while the server runs)");
    return 0;
  }
  const entry = (options.email ?? "").trim().toLowerCase();
  if (!entry || (!entry.startsWith("@") && !entry.includes("@")) || /\s/.test(entry)) {
    io.error("give an email address, or @domain for everyone at that domain");
    return 2;
  }
  if (options.password || options.accessAction === "password") {
    const membership = {
      admins: process.env.DUSK_SIGNIN_EMAILS === undefined ? admins : parseAllowList(process.env.DUSK_SIGNIN_EMAILS),
      members: process.env.DUSK_SIGNIN_MEMBER_EMAILS === undefined ? members : parseAllowList(process.env.DUSK_SIGNIN_MEMBER_EMAILS),
    };
    if (options.accessAction === "password" && !allowedScopes(entry, membership)) {
      io.error("add this email to the sign-in list before setting a password");
      return 1;
    }
    if (entry.startsWith("@")) { io.error("give an individual email address for a password"); return 2; }
    try {
      const password = await secret("New password: ");
      const problem = passwordProblem(password);
      if (problem) throw new Error(problem);
      if (password !== await secret("Confirm password: ")) throw new Error("passwords do not match");
      await new PasswordStore(options.dataDir).set(entry, password);
    } catch (error) { io.error(message(error)); return 1; }
    if (options.accessAction === "password") { io.log("Password changed; existing account sessions are revoked on their next check."); return 0; }
  }
  const without = (items: string[]) => items.filter((item) => item !== entry);
  if (options.accessAction === "remove") {
    if (!admins.includes(entry) && !members.includes(entry)) {
      io.error(`${entry} is not on the list`);
      return 1;
    }
    new PasswordStore(options.dataDir).remove(entry);
    await write({ admins: without(admins), members: without(members) });
    io.log(`${entry} can no longer sign in (existing account sessions are revoked on their next check)`);
    return 0;
  }
  await write(options.chatOnly ? { admins: without(admins), members: [...without(members), entry] } : { admins: [...without(admins), entry], members: without(members) });
  io.log(`${entry} can sign in at /pair with ${options.password ? "a password or emailed code" : "an emailed code"} (${options.chatOnly ? "chat and approvals" : "full access"})`);
  if (overridden) io.log("note: DUSK_SIGNIN_EMAILS / DUSK_SIGNIN_MEMBER_EMAILS are set in the environment and win over this list while the server runs");
  return 0;
}
