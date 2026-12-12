import { createHash, randomBytes } from "node:crypto";
import type { ArtifactRecord, ArtifactsRepo } from "../db/types.ts";
import { AUTO_HOLD, holdWeight, type ArtifactService, type Mail } from "../artifacts/service.ts";
import { CLASSIFIER_MAX_SCORE, type Classifier } from "./classifier.ts";
import { NO_EXCERPT, RULES_VERSION, UNSCANNABLE, verdictOf, type Action, type ScanInput, type Severity, type Verdict } from "./rules.ts";
import { inlineRunner, ScanTimeout, type ScanRunner } from "./runner.ts";
import { OpenFlagExists, type FlagRow, type MailLine, type MailRow, type ModerationStore } from "./store.ts";

const MINUTE = 60_000, HOUR = 60 * MINUTE, DAY = 24 * HOUR;

/** Queue, debounce, mail and health numbers; docs/artifacts.md "Automatic flagging" repeats them. */
export const MODERATION = {
  /** scans running at once in this process */
  concurrency: 2,
  /** a claimed job is someone's for this long; past it a restart or another tick takes it again */
  leaseMs: 2 * MINUTE,
  /** reading one artifact's content */
  readTimeoutMs: 20_000,
  /** a shared doc is scanned at most this often while it is edited */
  docGapMs: 5 * MINUTE,
  /** and this long after the edit that queued it, so a burst of typing is one scan */
  docDelayMs: 30_000,
  /** live doc stores (every few seconds while typing) reach the queue at most this often per doc */
  docNoteEveryMs: MINUTE,
  /** recently changed shared artifacts are queued again on this cadence, in case a hook was missed */
  sweepEveryMs: 10 * MINUTE,
  maxAttempts: 6,
  /** flags mailed together: the first waits this long for others */
  batchMs: MINUTE,
  /** a hold is mailed sooner */
  holdBatchMs: 15_000,
  /** a mail that failed this many times is given up (counted as a mail failure in health) */
  mailAttempts: 10,
  /** the digest of low flags, once a day after this UTC hour */
  digestHourUtc: 8,
  health: { stuckMs: 15 * MINUTE, highOpenMs: 2 * HOUR, backlog: 5_000 },
} as const;

export interface ModerationOptions {
  repo: ArtifactsRepo;
  service: Pick<ArtifactService, "contentOf" | "shownVersion" | "audit">;
  store: ModerationStore;
  /** DUSK_ARTIFACTS_MODERATION: off stops every scan; hooks then do nothing */
  scanning: boolean;
  /** DUSK_ARTIFACTS_AUTO_HOLD=1: hold at once on a hold verdict; off (the default) flags and mails with a hold recommended */
  autoHold: boolean;
  publicUrl: string;
  usercontentOrigin: string;
  reportEmails: string[];
  mail: Mail | null;
  closeLive(id: string): void;
  runner?: ScanRunner;
  classifier?: Classifier | null;
  now?: () => number;
  log?: (line: string) => void;
  /** the user-content host answering; defaults to GET <origin>/robots.txt */
  probeUsercontent?: () => Promise<{ ok: boolean; status: number | null }>;
}

const sha = (text: string) => createHash("sha256").update(text).digest("hex");
const fuzzyOf = (text: string) => sha(text.toLowerCase().replace(/\d+/g, "0").replace(/[^a-z0]+/g, " ").trim().slice(0, 200_000));
const shared = (record: ArtifactRecord) => (record.state === "active" || record.state === "under_review") && (record.share.level === "link" || record.share.level === "public");
const RANK: Record<Severity, number> = { low: 1, medium: 2, high: 3 };
const ACTION_RANK: Record<Action, number> = { digest: 1, notify: 2, hold: 3 };
const short = (error: unknown) => ((error as Error)?.message ?? String(error)).replace(/\s+/g, " ").slice(0, 200);

function withTimeout<T>(promise: Promise<T>, ms: number, what: string): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  return Promise.race([promise, new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error(`${what} took over ${ms} ms`)), ms); })]).finally(() => clearTimeout(timer));
}

export function createModeration(options: ModerationOptions) {
  const { store, repo } = options;
  const now = options.now ?? Date.now;
  const log = options.log ?? (line => console.warn(line));
  const runner = options.runner ?? inlineRunner();
  const mailOn = !!options.mail && options.reportEmails.length > 0;
  const docNoted = new Map<string, number>();
  let running = 0, ticking = false, timer: NodeJS.Timeout | null = null;

  async function enqueueIfShared(id: string, reason: string, delayMs: number, gapMs: number) {
    const record = await repo.getArtifact(id);
    if (!record || !shared(record)) return;
    await store.enqueue(id, reason, new Date(now() + delayMs), gapMs);
  }

  /** Security: a failing hook must never fail the save, share or edit it rides on, so every error stops here */
  function safely(what: string, work: () => Promise<unknown>) {
    if (!options.scanning) return;
    try { void work().catch(error => log(`moderation: ${what} failed (${short(error)})`)); } catch (error) { log(`moderation: ${what} failed (${short(error)})`); }
  }

  /** the service's hook: a share level changed or a version was written */
  function changed(record: ArtifactRecord, why: "share" | "version", sharerIp?: string) {
    safely(`queueing ${record._id}`, async () => {
      if (!shared(record)) return;
      await store.enqueue(record._id, why, new Date(now()), 0);
      if (why === "share" && sharerIp) sharers.set(record._id, { ip: sharerIp, at: now() });
    });
  }
  const sharers = new Map<string, { ip: string; at: number }>();

  /** the live documents' hook: a document's state was stored (every few seconds while people type) */
  function docStored(name: string) {
    const m = /^doc:(a[a-z0-9]{21})$/.exec(name);
    if (!m) return;
    const id = m[1]!, last = docNoted.get(id) ?? 0;
    if (now() - last < MODERATION.docNoteEveryMs) return;
    docNoted.set(id, now());
    if (docNoted.size > 5_000) for (const [key, at] of docNoted) if (now() - at > MODERATION.docNoteEveryMs) docNoted.delete(key);
    safely(`queueing doc ${id}`, () => enqueueIfShared(id, "doc", MODERATION.docDelayMs, MODERATION.docGapMs));
  }

  /** what a non-member sees, and who wrote it as far as the records say */
  async function readInput(record: ArtifactRecord): Promise<{ input: ScanInput; writer: NonNullable<FlagRow["writer"]> }> {
    const shown = record.kind === "app" ? await options.service.shownVersion(record, "viewer") : undefined;
    const read = await options.service.contentOf(record, shown ?? undefined);
    const version = read.version ? await repo.getVersion(record._id, read.version) : null;
    const members = await repo.listMembers(record._id);
    // Security: a doc's live edits carry no author, so anyone who could edit it (an editor, a guest on an editable link)
    // could have written what was flagged
    const linkEdits = (record.share as { linkRole?: string }).linkRole !== undefined && (record.share as { linkRole?: string }).linkRole !== "view";
    const editors = members.some(member => member.acceptedAt && member.role === "editor");
    const accountId = version?.author.accountId ?? record.lastEditedBy.accountId ?? null;
    const owner = accountId === record.ownerId && record.lastEditedBy.accountId === record.ownerId;
    return { input: { kind: record.kind, format: record.format, title: record.title, text: read.content },
      writer: { accountId, owner, othersCanEdit: linkEdits || (record.kind === "doc" && editors) } };
  }

  async function verdictFor(input: ScanInput, context: Parameters<ScanRunner["run"]>[1]): Promise<Verdict> {
    const verdict = await runner.run(input, context);
    if (!options.classifier) return verdict;
    try {
      const extra = await withTimeout(options.classifier.classify(input, AbortSignal.timeout(15_000)), 16_000, "the classifier");
      const clamped = extra.map(item => ({ ...item, score: Math.min(CLASSIFIER_MAX_SCORE, Math.max(0, Number(item.score) || 0)), rule: `classifier.${options.classifier!.name}.${String(item.rule).slice(0, 60)}` }));
      // the classifier never raises a category to a hold: its findings count only up to notify
      const merged = verdictOf([...verdict.findings, ...clamped]);
      return { ...merged, action: merged.action === "hold" && verdict.action !== "hold" ? "notify" : merged.action };
    } catch (error) {
      log(`moderation: the classifier failed (${short(error)})`);
      return verdict;
    }
  }

  async function scanOne(id: string, job: { force?: boolean; holdOk?: boolean } = {}): Promise<"skipped" | "clean" | "flagged" | "cleared"> {
    const record = await repo.getArtifact(id);
    if (!record || !shared(record)) return "skipped";
    const { input, writer } = await withTimeout(readInput(record), MODERATION.readTimeoutMs, "reading the content");
    const hash = sha(`${RULES_VERSION}\n${record.kind}\n${input.title}\n${input.text}`);
    const before = await store.getScan(id);
    const open = await store.openFlagOf(id);
    if (!job.force && before?.hash === hash && before.rules === RULES_VERSION) return "skipped";
    const sharer = sharers.get(id);
    sharers.delete(id);
    const scan = { _id: id, hash, fuzzy: fuzzyOf(input.text), ownerId: record.ownerId, scannedAt: new Date(now()), rules: RULES_VERSION,
      firstSharedAt: before?.firstSharedAt ?? new Date(sharer?.at ?? now()), sharerIp: before?.sharerIp ?? sharer?.ip ?? null };
    if (await store.isCleared(id, hash)) { await store.putScan(scan); return "cleared"; }
    const context = await store.spamCounts(scan, new Date(now() - DAY), new Date(now() - HOUR));
    let verdict: Verdict;
    try { verdict = await verdictFor(input, context); } catch (error) {
      // Security: content padded until the scan runs out of time is reported, never silently dropped
      if (!(error instanceof ScanTimeout)) throw error;
      log(`moderation: scanning ${id} timed out; flagged as unscannable`);
      verdict = verdictOf([UNSCANNABLE]);
    }
    await store.putScan(scan);
    if (!verdict.action || !verdict.severity) return "clean";
    await raise(record, verdict, hash, open, writer, !!job.holdOk);
    return "flagged";
  }

  /** moves the artifact to under_review for a flag, closes its live connections and tells its owner (not for CSAM) */
  async function applyHold(flag: FlagRow, by: string): Promise<boolean> {
    if (!await repo.moveState(flag.artifactId, "active", "under_review")) return false;
    options.closeLive(flag.artifactId);
    await store.updateFlag(flag._id, { held: true, wouldHold: false, holdBlocked: null });
    await options.service.audit(by, "mod_hold", flag.artifactId, { flag: flag._id, categories: flag.categories.map(c => c.category).join(",") });
    const record = await repo.getArtifact(flag.artifactId);
    if (record && !flag.categories.some(c => c.category === "csam")) await tellOwner(record);
    return true;
  }

  async function raise(record: ArtifactRecord, verdict: Verdict, hash: string, open: FlagRow | null, writer: NonNullable<FlagRow["writer"]>, holdOk: boolean) {
    const at = new Date(now());
    const severity = verdict.severity!, action = verdict.action!;
    let flag: FlagRow;
    if (open) {
      const categories = [...new Map([...open.categories, ...verdict.categories].map(item => [item.category, item])).values()];
      flag = (await store.updateFlag(open._id, { findings: verdict.findings, categories, contentHash: hash, updatedAt: at, title: record.title, shareLevel: record.share.level,
        severity: RANK[severity] > RANK[open.severity] ? severity : open.severity, action: ACTION_RANK[action] > ACTION_RANK[open.action] ? action : open.action, writer }))!;
    } else {
      flag = { _id: `flag_${randomBytes(9).toString("base64url")}`, artifactId: record._id, ownerId: record.ownerId, status: "open", severity, action, held: false,
        categories: verdict.categories, findings: verdict.findings, contentHash: hash, kind: record.kind, shareLevel: record.share.level, title: record.title, createdAt: at, updatedAt: at, writer };
      try { await store.insertFlag(flag); } catch (error) {
        if (!(error instanceof OpenFlagExists)) throw error;
        return raise(record, verdict, hash, await store.openFlagOf(record._id), writer, holdOk);
      }
    }
    const rules = verdict.findings.map(item => item.rule);
    await options.service.audit("system", "mod_flag", record._id, { flag: flag._id, severity, action, categories: verdict.categories.map(c => c.category).join(","), rules: rules.join(",").slice(0, 500),
      writer: writer.owner ? "owner" : "other", others_can_edit: writer.othersCanEdit });
    let blocked: string | null = null;
    if (action === "hold" && !flag.held) {
      // Security: an editor or a guest must not be able to get the owner's artifact hidden by pasting trigger text
      blocked = !options.autoHold && !holdOk ? "auto_hold_off" : !writer.owner ? "not_owner_written" : writer.othersCanEdit ? "others_can_edit" : null;
      if (blocked || !await applyHold(flag, "system")) flag = (await store.updateFlag(flag._id, { wouldHold: true, holdBlocked: blocked ?? "not_active" }))!;
      else flag = (await store.getFlag(flag._id))!;
    }
    if (action === "digest" || !mailOn) return;
    const line: MailLine = { flagId: flag._id, artifactId: record._id, title: record.title.slice(0, 120), severity, action, held: flag.held, categories: verdict.categories.map(c => c.category).sort(), rules,
      excerpts: verdict.findings.flatMap(item => item.excerpt && !NO_EXCERPT.has(item.category) ? [item.excerpt] : []).slice(0, 3), shareLevel: record.share.level, holdBlocked: flag.held ? null : blocked };
    // one mail per artifact and content: an edit that changes nothing flagged, or a re-scan, never mails again
    await store.addMail({ _id: `flag|${record._id}|${hash}`, status: "pending", kind: "flag", createdAt: at, attempts: 0, line });
  }

  async function tellOwner(record: ArtifactRecord) {
    const owner = await repo.getAccount(record.ownerId);
    if (!options.mail || !owner?.email || owner.deletedAt) return;
    const lines = [`Your artifact "${record.title}" is hidden while the dusk bot team reviews it, after an automatic check flagged it.`,
      "You can still open it. Nobody else can until the review is done.", "Reply to this email if you think this was a mistake."];
    await options.mail.send({ to: owner.email, subject: "Your dusk bot artifact is hidden while it is reviewed", text: lines.join("\n\n"), html: lines.map(line => `<p>${escapeHtml(line)}</p>`).join(""), transactional: true })
      .catch(error => log(`moderation: the owner notice for ${record._id} failed (${short(error)})`));
  }

  async function process(id: string, seq: number, attempts: number, flags: { force?: boolean; holdOk?: boolean }) {
    try {
      const outcome = await scanOne(id, flags);
      await store.done(id, seq, new Date(now()));
      await store.patchState({ lastScanAt: new Date(now()) });
      return outcome;
    } catch (error) {
      const last = attempts >= MODERATION.maxAttempts;
      log(`moderation: scanning ${id} failed (${short(error)})${last ? "; given up" : ""}`);
      await store.failed(id, short(error), last ? null : new Date(now() + Math.min(30 * MINUTE, 30_000 * 2 ** (attempts - 1))));
      await store.patchState({ lastScanFailureAt: new Date(now()) }, { scanFailures: 1 });
    }
  }

  async function work() {
    const started: Promise<unknown>[] = [];
    while (running < MODERATION.concurrency) {
      const job = await store.claim(new Date(now()), MODERATION.leaseMs);
      if (!job) break;
      running++;
      started.push(process(job._id, job.seq, job.attempts, { force: job.force, holdOk: job.holdOk }).finally(() => { running--; }));
    }
    await Promise.all(started);
  }

  async function sweep() {
    const state = await store.state();
    if (state.lastSweepAt && now() - state.lastSweepAt.getTime() < MODERATION.sweepEveryMs) return;
    const since = new Date((state.lastSweepAt?.getTime() ?? now() - DAY) - MINUTE);
    const ids = await store.changedShared(since, 2_000);
    for (const id of ids) await store.enqueue(id, "sweep", new Date(now()), MODERATION.docGapMs);
    await store.patchState({ lastSweepAt: new Date(now()) });
  }

  async function backfill(after: string, limit: number) {
    const ids = await store.sharedPage(after, Math.min(Math.max(1, limit), 1_000));
    for (const id of ids) await store.enqueue(id, "backfill", new Date(now()), 0);
    return { queued: ids.length, next: ids.length ? ids[ids.length - 1]! : null };
  }

  /** sends rows as one mail per admin; an admin who already got a row (a send that failed part way) is skipped for it */
  async function sendBatch(rows: MailRow[], subject: string, linesFor: (rows: MailRow[]) => string[]): Promise<boolean> {
    const ids = rows.map(row => row._id);
    const batch = randomBytes(6).toString("hex");
    if (await store.setMail(ids, { status: "sending", batch }, "pending") !== ids.length) {
      const mine = (await store.mailWith("sending", 500)).filter(row => row.batch === batch).map(row => row._id);
      await store.setMail(mine, { status: "pending", batch: null }, "sending");
      return false;
    }
    let failed = false;
    for (const to of options.reportEmails) {
      const due = rows.filter(row => !row.sentTo?.includes(to));
      if (!due.length) continue;
      const lines = linesFor(due);
      try {
        await options.mail!.send({ to, subject, text: lines.join("\n\n"), html: lines.map(line => `<p>${escapeHtml(line)}</p>`).join(""), transactional: true });
        await store.addSentTo(due.map(row => row._id), to);
      } catch (error) {
        failed = true;
        log(`moderation: the moderation mail to one admin failed (${short(error)})`);
      }
    }
    if (!failed) {
      await store.setMail(ids, { status: "sent", doneAt: new Date(now()) }, "sending");
      await store.patchState({ lastMailAt: new Date(now()) });
      return true;
    }
    await store.incMailAttempts(ids);
    const giveUp = rows.every(row => row.attempts + 1 >= MODERATION.mailAttempts);
    await store.setMail(ids, { status: giveUp ? "failed" : "pending", batch: null, ...(giveUp ? { doneAt: new Date(now()) } : {}) }, "sending");
    await store.patchState({ lastMailFailureAt: new Date(now()) }, { mailFailures: 1 });
    return false;
  }

  async function flushMail() {
    if (!mailOn) return;
    // Security: a send whose outcome a crash hid is never sent again, so nobody gets the same alert twice
    const stale = (await store.mailWith("sending", 500)).filter(row => now() - row.createdAt.getTime() > 10 * MINUTE);
    if (stale.length) {
      await store.setMail(stale.map(row => row._id), { status: "failed", doneAt: new Date(now()) }, "sending");
      log(`moderation: ${stale.length} moderation mails were cut off by a restart and are not resent`);
    }
    const rows = (await store.mailWith("pending", 200)).filter(row => row.kind === "flag" && row.line);
    if (!rows.length) return;
    const urgent = (row: MailRow) => row.line!.held || row.line!.action === "hold";
    const wait = rows.some(urgent) ? MODERATION.holdBatchMs : MODERATION.batchMs;
    if (now() - rows[0]!.createdAt.getTime() < wait) return;
    const held = rows.filter(row => row.line!.held).length, recommended = rows.filter(row => !row.line!.held && row.line!.action === "hold").length;
    const subject = held ? `Artifacts held automatically: ${held}${rows.length > held ? `, flagged: ${rows.length - held}` : ""}`
      : recommended ? `Artifacts flagged, hold recommended: ${recommended}${rows.length > recommended ? `, other flags: ${rows.length - recommended}` : ""}` : `Artifacts flagged: ${rows.length}`;
    await sendBatch(rows, subject, due => mailLines(due.map(row => row.line!)));
  }

  const script = "node apps/artifacts/scripts/moderation.ts";
  const BLOCKED: Record<string, string> = { auto_hold_off: "auto-hold is off", not_owner_written: "not held automatically: someone other than the owner wrote this content", others_can_edit: "not held automatically: people other than the owner can edit it", not_active: "it was not active" };
  function mailLines(items: MailLine[]): string[] {
    const recommend = items.filter(item => !item.held && item.action === "hold");
    const top = recommend.length
      ? recommend.map(item => `Hold recommended for "${item.title}": ${script} hold ${item.flagId} (or take it down: node apps/artifacts/scripts/takedown.ts ${item.artifactId} --reason "...")`)
      : ["The automatic check flagged shared artifacts."];
    const lines = items.map(item => [`${item.held ? "HELD" : item.action === "hold" ? `HOLD RECOMMENDED (${BLOCKED[item.holdBlocked ?? "auto_hold_off"] ?? "not held"})` : item.severity.toUpperCase()}: "${item.title}" (${item.artifactId}, ${item.shareLevel})`,
      `Categories: ${item.categories.join(", ")}. Rules: ${item.rules.join(", ")}.`,
      ...item.excerpts.map(text => `Excerpt: ${text}`),
      `${options.publicUrl}/a/${item.artifactId}`,
      item.held ? `False positive? One step undoes the hold: POST ${options.publicUrl}/v1/admin/moderation/flags/${item.flagId}/clear, or on the VPS ${script} clear ${item.flagId}`
        : `Flag ${item.flagId}: hold with ${script} hold ${item.flagId}, clear with ${script} clear ${item.flagId}, or take it down with node apps/artifacts/scripts/takedown.ts ${item.artifactId} --reason "..."`,
    ].join("\n"));
    return [...top, `Open flags: GET ${options.publicUrl}/v1/admin/moderation/flags, or ${script} flags.`, ...lines];
  }

  async function digest() {
    if (!mailOn) return;
    const time = now(), today = Math.floor(time / DAY) * DAY;
    if (time < today + MODERATION.digestHourUtc * HOUR) return;
    const day = new Date(today - DAY).toISOString().slice(0, 10);
    const key = `digest|${day}`;
    const low = (await store.listFlags({ status: "open", limit: 500, before: new Date(today) })).filter(row => row.action === "digest" && row.createdAt.getTime() >= today - DAY);
    if (!low.length) return;
    const row: MailRow = { _id: key, status: "pending", kind: "digest", createdAt: new Date(time), attempts: 0 };
    if (!await store.addMail(row)) {
      const existing = (await store.mailWith("pending", 500)).find(item => item._id === key);
      if (!existing) return;
      return void await sendBatch([existing], `Artifacts digest for ${day}: ${low.length} low flags`, () => digestLines(low));
    }
    await sendBatch([row], `Artifacts digest for ${day}: ${low.length} low flags`, () => digestLines(low));
  }
  const digestLines = (rows: FlagRow[]) => ["Low-severity flags from yesterday. Nothing was held or mailed for them.",
    ...rows.slice(0, 100).map(row => `"${row.title}" (${row.artifactId}): ${row.findings.map(item => item.rule).join(", ")}. Clear: node apps/artifacts/scripts/moderation.ts clear ${row._id}`),
    ...(rows.length > 100 ? [`and ${rows.length - 100} more: node apps/artifacts/scripts/moderation.ts flags`] : [])];

  async function tick() {
    if (!options.scanning || ticking) return;
    ticking = true;
    try {
      for (const [what, step] of [["sweep", sweep], ["scan", work], ["mail", flushMail], ["digest", digest]] as const) {
        await step().catch(error => log(`moderation: ${what} failed (${short(error)})`));
      }
    } finally { ticking = false; }
  }

  /** Clears a flag as a false positive: its content is remembered, and a hold this flag made is undone unless reports also hold it. */
  async function clear(flagId: string, by: string, note?: string) {
    const flag = await store.getFlag(flagId);
    if (!flag) return { ok: false as const, error: "not_found" };
    if (flag.status !== "open") return { ok: false as const, error: "not_open" };
    await store.addClear(flag.artifactId, flag.contentHash, by, new Date(now()));
    await store.updateFlag(flagId, { status: "cleared", closedAt: new Date(now()), closedBy: by, note: note?.slice(0, 300) ?? null });
    let released = false;
    if (flag.held) {
      const reports = await repo.reportsSince(flag.artifactId, new Date(now() - AUTO_HOLD.windowMs));
      if (holdWeight(reports.filter(item => item.status === "open")) < AUTO_HOLD.reports) released = await repo.moveState(flag.artifactId, "under_review", "active");
    }
    await options.service.audit(by, "mod_clear", flag.artifactId, { flag: flagId, released });
    return { ok: true as const, released };
  }

  /** an admin's hold for an open flag (what the mail recommends when auto-hold is off or blocked) */
  async function hold(flagId: string, by: string) {
    const flag = await store.getFlag(flagId);
    if (!flag) return { ok: false as const, error: "not_found" };
    if (flag.status !== "open") return { ok: false as const, error: "not_open" };
    if (flag.held) return { ok: true as const, held: true };
    const record = await repo.getArtifact(flag.artifactId);
    if (!record || record.state !== "active") return { ok: false as const, error: "not_active" };
    return { ok: true as const, held: await applyHold(flag, by) };
  }

  /** an admin reinstated or took down the artifact: its open flag closes (reinstated counts as cleared, so the content is remembered) */
  async function resolved(artifactId: string, how: "reinstated" | "taken_down", by: string) {
    if (!options.scanning) return;
    try {
      const flag = await store.openFlagOf(artifactId);
      if (!flag) return;
      if (how === "reinstated") await store.addClear(artifactId, flag.contentHash, by, new Date(now()));
      await store.updateFlag(flag._id, { status: how === "reinstated" ? "cleared" : "actioned", closedAt: new Date(now()), closedBy: by, held: false });
      await options.service.audit(by, how === "reinstated" ? "mod_clear" : "mod_actioned", artifactId, { flag: flag._id });
    } catch (error) { log(`moderation: closing the flag of ${artifactId} failed (${short(error)})`); }
  }

  /** open flags, newest first; one whose artifact is gone or taken down is closed as actioned on the way */
  async function flags(query: { status?: FlagRow["status"]; limit?: number }) {
    const rows = await store.listFlags({ status: query.status ?? "open", limit: Math.min(200, Math.max(1, query.limit ?? 50)) });
    const out = [];
    for (const row of rows) {
      const record = await repo.getArtifact(row.artifactId);
      if (row.status === "open" && (!record || record.state === "taken_down")) {
        await store.updateFlag(row._id, { status: "actioned", closedAt: new Date(now()), closedBy: "takedown" });
        if ((query.status ?? "open") === "open") continue;
        row.status = "actioned";
      }
      out.push({ id: row._id, artifactId: row.artifactId, title: row.title, kind: row.kind, shareLevel: row.shareLevel, state: record?.state ?? "deleted", status: row.status,
        severity: row.severity, action: row.action, held: row.held, wouldHold: !!row.wouldHold, holdBlocked: row.holdBlocked ?? null, writer: row.writer ?? null, categories: row.categories,
        findings: row.findings.map(item => NO_EXCERPT.has(item.category) ? { rule: item.rule, category: item.category, score: item.score } : item),
        createdAt: row.createdAt.getTime(), updatedAt: row.updatedAt.getTime(), url: `${options.publicUrl}/a/${row.artifactId}` });
    }
    return out;
  }

  async function probeUsercontent() {
    if (options.probeUsercontent) return options.probeUsercontent();
    try {
      const res = await fetch(`${options.usercontentOrigin}/robots.txt`, { redirect: "manual", signal: AbortSignal.timeout(4_000) });
      await res.body?.cancel().catch(() => {});
      return { ok: res.status === 200, status: res.status };
    } catch { return { ok: false, status: null }; }
  }

  async function health(database: () => Promise<boolean>) {
    const time = now();
    const [db, usercontent] = await Promise.all([database(), probeUsercontent()]);
    if (!db) return { ok: false, now: time, problems: ["database: the artifacts database is not answering"], usercontent, scanning: options.scanning, autoHold: options.autoHold };
    const [queue, flagsNow, state, mailRows, underReview] = await Promise.all([store.queueStats(new Date(time)), store.flagStats(), store.state(), store.mailCounts(), store.underReviewCount()]);
    const oldestOverdueMs = queue.oldestOverdueAt ? time - queue.oldestOverdueAt.getTime() : 0;
    const oldestHighMs = flagsNow.oldestOpenHighAt ? time - flagsNow.oldestOpenHighAt.getTime() : 0;
    const problems: string[] = [];
    if (!usercontent.ok) problems.push(`usercontent: ${options.usercontentOrigin} answered ${usercontent.status ?? "nothing"}`);
    if (options.scanning && oldestOverdueMs > MODERATION.health.stuckMs) problems.push(`scanner_stuck: the oldest due scan has waited ${Math.round(oldestOverdueMs / MINUTE)} min`);
    if (options.scanning && queue.pending > MODERATION.health.backlog) problems.push(`scanner_backlog: ${queue.pending} scans waiting`);
    if (queue.dead) problems.push(`scans_failed: ${queue.dead} artifacts could not be scanned after ${MODERATION.maxAttempts} tries`);
    if (oldestHighMs > MODERATION.health.highOpenMs) problems.push(`flag_unhandled: a high-severity flag has been open ${Math.round(oldestHighMs / MINUTE)} min`);
    if (mailRows.failed) problems.push(`mail_failed: ${mailRows.failed} moderation mails did not go out`);
    return {
      ok: problems.length === 0, now: time, problems, usercontent, scanning: options.scanning, autoHold: options.autoHold, mail: mailOn ? "on" : "off",
      queue: { pending: queue.pending, overdue: queue.overdue, oldestOverdueMs, dead: queue.dead },
      lastScanAt: state.lastScanAt?.getTime() ?? null, lastSweepAt: state.lastSweepAt?.getTime() ?? null,
      scanFailures: { total: state.scanFailures, lastAt: state.lastScanFailureAt?.getTime() ?? null },
      flags: { open: flagsNow.open, oldestOpenHighMs: oldestHighMs },
      underReview,
      mailFailures: { total: state.mailFailures, lastAt: state.lastMailFailureAt?.getTime() ?? null, givenUp: mailRows.failed, pending: mailRows.pending },
    };
  }

  return {
    changed,
    docStored,
    tick,
    scanOne,
    backfill,
    clear,
    flags,
    health,
    hold,
    resolved,
    /** `force`: scan even unchanged content; `hold`: this scan may hold while auto-hold is off (the owner check still applies) */
    rescan: (id: string, flags: { force?: boolean; hold?: boolean } = {}) => store.enqueue(id, "admin", new Date(now()), 0, { force: flags.force || flags.hold, holdOk: flags.hold }),
    start(everyMs = 5_000) {
      if (!options.scanning || timer) return;
      timer = setInterval(() => void tick(), everyMs);
      timer.unref();
    },
    async close() { if (timer) clearInterval(timer); timer = null; await runner.close(); },
  };
}
export type Moderation = ReturnType<typeof createModeration>;

const escapeHtml = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
