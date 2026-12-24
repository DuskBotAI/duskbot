// Security invariant: a MEMORY.md line is a standing rule only when memory_update action=rule wrote it from the
// person's own message and recorded it here. Bots can edit MEMORY.md with their file tools, never this table, so a line
// that only starts with RULE_PREFIX is an ordinary note: not pinned, not restated, and filtered like any other.
import { factIdentity, parseMemoryEntries, standingRule } from "./memory-entries.ts";
import { memoryStoreDb } from "./message-db.ts";

/** Records the saved entry line as a verified rule of `owner`, sourced to the person's message. */
export function recordStandingRule(owner: string, entryLine: string, messageId: string, now = Date.now()): void {
  const body = parseMemoryEntries(entryLine)[0]?.body;
  if (!body || !standingRule(body)) return;
  memoryStoreDb().prepare("INSERT OR IGNORE INTO standing_rules (owner, ident, message_id, created_at) VALUES (?, ?, ?, ?)")
    .run(owner, factIdentity(body), messageId, now);
}

/** The identities of `owner`'s verified rule bodies. */
export function verifiedRules(owner: string): Set<string> {
  const rows = memoryStoreDb().prepare("SELECT ident FROM standing_rules WHERE owner = ?").all(owner) as Array<{ ident: string }>;
  return new Set(rows.map((row) => row.ident));
}

/** A rule entry `owner`'s memory_update wrote, by its body. */
export function isVerifiedRule(body: string, rules: ReadonlySet<string>): boolean {
  return standingRule(body) && rules.has(factIdentity(body));
}
