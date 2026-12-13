import { randomUUID } from "node:crypto";
import { mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";

import { DATA_DIR } from "./config.ts";
import type { RuntimeEvent } from "./contracts.ts";
import { OwnedFile } from "./atomic.ts"; import { saveSoon } from "./save-batch.ts";
import { redactSecretsInText } from "./redact.ts";
import { withoutEchoedPrompt } from "../shared/failed-turn.ts"; import type { RoutineFailedFor } from "../shared/usage-signals.ts";
import { activeRunsOf, catchUpMsOf, enabledHereOf, missedError, nextDueOf, schedulerDueOf, upcomingOf, wakeHoldOf } from "./routine-due.ts"; import { dropQuietFields, nextTicks, quietPatch, stripOf } from "./routine-quiet.ts";
import { startDueTimer, type DueTimer } from "./due-timer.ts";
import type { GroupGoalRunStatus } from "../shared/group-goal-run.ts";
import { intervalHasRestrictions, latestIntervalOccurrence } from "./routine-intervals.ts";
import { initialOccurrence, intervalDispatch, limitResetOccurrence, mergeScheduleUpdate, nextOccurrence, RoutineScheduleError, type RoutineSchedule, type RoutineScheduleInput } from "./routine-schedules.ts";
import { runsOnce } from "../shared/limit-reset.ts"; import { removeSpentOnce } from "./routine-spent.ts";
import {
  isRoutineProblemRun, type RoutineQuietFields, type RoutineQuietInput, type RoutineAccess, type RoutineChain, type RoutineCheck, type RoutineContextAttachment, type RoutineDelivery, type RoutineIntervalWindow, type RoutineRetryCause,
  type RoutineHoldCause, type RoutinePause, type RoutineRunReport, type RoutineRunStatus, type RoutineRunTrigger,
} from "../shared/routines.ts";
import type { PartPair, RoutinePart } from "./package-parts.ts";
import {
  composeExecutionPrompt, continuityCarry, routineMemory, ROUTINE_NOTES_MAX, ROUTINE_DEFERRAL_NOTICE_MS, ROUTINE_DELETED, ROUTINE_SKIPPED_WHILE_WAITING, ROUTINE_SUPERSEDED,
  routineFailure, routineHostWarning, skipNeedsNotice, supersededBy,
} from "./routine-execution.ts";
import {
  dispatchRefusal, engineFacts, joinedChatTaken, loadOwnerNotices, recoverRun, requeueOnce, silentEnd, waitForChat, wakeBusyWaits, weekRuns, type RoutineAlert, type RoutineFailureFacts, type RoutineOwnerNotice,
} from "./routine-recovery.ts";
import { answeredInChat, matchesAsk, openAsk, settleAsk, stopDue, waitingFor, type RoutineRunAsk } from "./routine-waits.ts";
import { failsLikeLastOutcome, outcomesNewestFirst } from "./routine-outcomes.ts"; import { againRefusal, type AgainOutcome } from "./routine-again.ts";
import { EVENT_RETRY_WINDOW_MS, loadEventReceipts, MAX_EVENT_RECEIPTS, type EventRunReceipt } from "./routine-event-receipts.ts";
import { attachmentPathsOf, attachmentsMalformed } from "./routine-attachments.ts";
import { loadInstalledPackage, loadRequestReceipts, loadRoutine, loadRun } from "./routine-load.ts";
import { applyHolds, holdCauses, type AppliedHolds } from "./routine-holds.ts";
import { sanitizeInput } from "./routine-input.ts"; import { dropOwnModels, ownModelsPatch, type OwnModels, type OwnModelsInput } from "./own-models.ts";
import { carryOn, chainReads, checksAfterChainPatch, type ChainHost } from "./routine-chain.ts"; import { routineRunContext } from "./routine-chat-since.ts"; import type { Message } from "./store.ts";
import type { RoutineRequestCommit, RoutineRequestCommitFor, RoutineRequestReceipt } from "./routine-request-receipt.ts";
export type { RoutineRequestCommit, RoutineRequestReceipt } from "./routine-request-receipt.ts";
import { checkHold, CHECK_BOOT_HOLD_MS, type CheckHold, type RoutineCheckContext } from "./routine-check-pacing.ts";
import { cloneRoutine, cloneRun, missingTargetMessage, ranApart, routineRequestOwnerKey, resolveRoutineResultsThread, routineRunDefinition, type ResultsThreadAllocation } from "./routine-run-definition.ts";

export type { RoutineContextAttachment, RoutineIntervalWindow, RoutineRunStatus, RoutineRunTrigger };
export { intervalHasRestrictions } from "./routine-intervals.ts";
export { nextOccurrence, RoutineScheduleError } from "./routine-schedules.ts";
export type { RoutineIntervalSchedule, RoutineIntervalScheduleInput, RoutineSchedule, RoutineScheduleInput } from "./routine-schedules.ts";

/** `cloud` requires the bot's own VPS computer; `maus` uses its configured target. Both keep the selected model. */
export type RoutineRunOn = "maus" | "cloud";
export type RoutineTarget = "bot" | "room-goal";
export type RoutineGoalStatus = Exclude<GroupGoalRunStatus, "working">;


export interface Routine extends RoutineQuietFields, OwnModels {
  id: string;
  name: string;
  prompt: string;
  target: RoutineTarget;
  botId: string;
  groupId?: string;
  runOn: RoutineRunOn;
  enabled: boolean;
  schedule: RoutineSchedule;
  durationMinutes: number;
  timeoutMinutes?: number; catchUpMinutes?: number;
  attachments?: RoutineContextAttachment[];
  continuity?: boolean; notes?: string;
  overlap?: "skip" | "queue";
  runOnStartup?: boolean;
  checks?: RoutineCheck[];
  access?: RoutineAccess;
  deliver?: RoutineDelivery;
  chain?: RoutineChain;
  checkedAt?: number;
  checkTrouble?: string;
  wakeAt?: number;
  skippedRuns?: number;
  lastSkippedAt?: number;
  failureStreak?: number;
  weekRuns?: { ok: number; total: number };
  warning?: string;
  heldFor?: RoutineHoldCause; pausedFor?: RoutinePause;
  sourceThreadId?: string;
  resultsThreadId?: string;
  installedPackage?: RoutinePackageStamp;
  nextRunAt: number | null;
  createdAt: number;
  updatedAt: number;
}

export interface RoutinePackageStamp {
  installId: string;
  key: string;
  parts: Record<RoutinePart, PartPair>;
}

export interface RoutineRun {
  id: string;
  routineId: string;
  routineName: string;
  prompt?: string;
  durationMinutes?: number;
  timeoutMinutes?: number;
  attachments?: RoutineContextAttachment[];
  target: RoutineTarget;
  goalStatus?: RoutineGoalStatus;
  groupId?: string;
  botId: string;
  runOn: RoutineRunOn;
  scheduledFor: number;
  status: RoutineRunStatus;
  manual: boolean; dryRun?: true;
  deferredAt?: number;
  deferredNoticeAt?: number;
  /** A queued run starts no earlier than this. */
  retryAt?: number;
  retried?: RoutineRetryCause;
  /** Starts it waited for its AI's usage limit to reset, apart from its one retry. */
  limitWaits?: number;
  /** When its current wait began; read only while the run is waiting. */
  waitingSince?: number;
  asked?: RoutineRunAsk;
  /** Time spent waiting on the person's answers, which the run limit does not count. */
  waitedMs?: number;
  triggerSource?: RoutineRunTrigger;
  /** "app": a connected-app event started it; "wait": a wait's follow-up did (its triggerSource stays "webhook", an outside event). */
  eventSource?: "app" | "wait" | "job" | "routine";
  webhookId?: string;
  deliveryId?: string;
  sourceThreadId?: string;
  resultsThreadId?: string;
  threadId?: string;
  startedAt?: number;
  finishedAt?: number;
  output?: string;
  attention?: string;
  error?: string; partial?: boolean; failedFor?: RoutineFailedFor; errorCode?: string; stopReason?: string;
  /** trigger action=fail: when the run's turn ends well, the run fails with this reason. */ failReason?: string;
  cost?: number | null;
  denials?: string[];
  report?: RoutineRunReport;
  access?: RoutineAccess;
  deliver?: RoutineDelivery;
  checkKey?: string; chainHops?: number; /** trigger action=again: the run that set this one, and how many such runs in a row it is. */ againOf?: string; againHops?: number;
  /** A posting script's output: the run's reply as written, posted with no AI turn; or why the script failed. */ post?: string | { error: string };
  /** Its script answers it: it never starts an AI turn and never counts toward the checks' daily AI runs. */ scriptOnly?: true;
  createdAt: number;
  seenAt?: number;
}

export interface RoutineInput extends RoutineQuietInput, OwnModelsInput {
  name: string;
  prompt: string;
  target?: RoutineTarget;
  botId: string;
  groupId?: string | null;
  runOn?: RoutineRunOn;
  enabled?: boolean;
  schedule: RoutineScheduleInput;
  durationMinutes?: number;
  timeoutMinutes?: number | null; catchUpMinutes?: number | null;
  attachments?: RoutineContextAttachment[];
  continuity?: boolean;
  overlap?: "skip" | "queue";
  runOnStartup?: boolean;
  checks?: RoutineCheck[] | null;
  access?: RoutineAccess | null;
  deliver?: RoutineDelivery | null;
  chain?: RoutineChain | null;
  resultsThreadId?: string | null;
}

interface RoutineFile {
  version: 1;
  frozenResultsCleared?: true;
  routines: Routine[];
  runs: RoutineRun[];
  routineRequestReceipts?: RoutineRequestReceipt[];
  webhookRunReceipts?: EventRunReceipt[];
  startupLaunchId?: string;
  ownerNotices?: RoutineOwnerNotice[];
  holds?: RoutineHoldCause[];
}


export type RoutineRequestOwner = Pick<RoutineRequestReceipt, "requestId" | "messageId" | "botId" | "threadId">;

/** What a routine's checks found: items for one AI run, a sentence while an app cannot be read, and the next time they
 * have something to do on time. */
export interface RoutineCheckResult { run?: { prompt: string; key: string; /** Posted as the reply, with no AI turn; an error fails the run. */ post?: string | { error: string }; /** Its place down a chain (RoutineRun.chainHops). */ hops?: number }; trouble?: string; wakeAt?: number; /** It read nothing: a run holds its last change, or none may start now. */ held?: true }

export interface RoutineChecks {
  /** Runs a routine's checks. With `hold` they may do only what needs no AI, and their items wait. */
  check(routine: Routine, context: RoutineCheckContext): Promise<RoutineCheckResult>;
  /** Items handed to a run that was never queued. */
  release(key: string): void;
  /** A run holding checked items ended. Called again on later changes to that run. */
  settled(run: RoutineRun): void;
}

export interface RoutineManagerOptions {
  file?: string;
  now?: () => number;
  /** Every payload must be `{ kind, … }`: the server numbers and replays frames by it. */
  emit?: (payload: Record<string, unknown>) => void;
  botState: (botId: string) => "ready" | "busy" | "missing";
  goalState?: (groupId: string | undefined, coordinatorBotId: string) => "ready" | "busy" | "missing";
  createTask: (botId: string, title: string, run?: RoutineRun) => { threadId: string } | null;
  /** The chat a run works in instead of a conversation of its own; its reports are its turns there. */
  joinConversation?: (run: RoutineRun) => string | null; /** A turn runs, settles or is queued in this chat. */ chatBusy?: (botId: string, threadId: string) => boolean; /** A chat's transcript for the run context of `routine`, or null where its runs may not read it. */ routineChat?: (routine: Routine, threadId: string) => readonly Message[] | null;
  createGoalTask?: (groupId: string, title: string) => { threadId: string } | null;
  isResultsThread?: (botId: string, threadId: string) => boolean;
  resolveResultsThread?: (routine: Routine, forceNew: boolean) => { threadId: string; main?: true } | undefined;
  /** The open room a routine made in a room reports to, so it reads that way from the moment it is made. */
  sourceResultsThread?: (routine: Routine) => string | undefined;
  eventResultsThread?: (event: { webhookId: string; webhookName: string; botId: string }) => string | undefined;
  frozenResultsThread?: (botId: string, threadId: string) => boolean;
  discardResultsThread?: (botId: string, threadId: string) => void;
  startTurn: (
    botId: string,
    threadId: string,
    prompt: string,
    runOn: RoutineRunOn,
    triggerSource: RoutineRunTrigger,
    onDispatchError: (message: string) => void,
  ) => Promise<void>;
  /** Posts a completed run's reply as the bot's own message in `threadId`, in place of a turn. */ postReply?: (botId: string, threadId: string, text: string, run: RoutineRun) => void;
  startGoal?: (
    groupId: string | undefined,
    threadId: string,
    prompt: string,
    coordinatorBotId: string,
    runId: string,
    onDispatchError: (message: string) => void,
  ) => Promise<void>;
  interruptTurn?: (botId: string, threadId: string) => Promise<void>;
  interruptGoal?: (
    groupId: string | undefined,
    threadId: string,
    outcome?: { status: "stopped" | "limit-reached"; detail: string },
  ) => Promise<void>;
  onRunChanged?: (run: RoutineRun) => void;
  onRunFailed?: (run: RoutineRun, alert?: RoutineAlert | null) => void;
  onRunDeferred?: (run: RoutineRun, alert?: RoutineAlert) => void;
  /** A run a restart cut off, before it starts again or fails: its old turn's work must not resume as well. */
  onRunCut?: (run: RoutineRun) => void;
  hasPendingDelegations?: (threadId: string) => boolean; /** Why a run that ended well in this thread must say a hand-off was refused, once; null when none was. */ refusedHandoff?: (threadId: string) => string | null;
  /** The turn in this thread is a routine's own, not one a person started there while its run waits on teammates. */
  routineTurn?: (threadId: string) => boolean;
  /** When an engine's usage limit resets (epoch ms), or null while that is not known. */
  limitResetAt?: (engine: string) => number | null;
  /** The bot has a backup engine to continue on when its own engine's usage limit refuses a run, or it is signed out. */
  limitBackup?: (botId: string, scope?: "engine" | "model" | "credits" | "signed-out", threadId?: string) => boolean;
  /** Work this thread handed to another bot is still open, so its wait is not only on the person. */
  handedOffWorkLive?: (threadId: string) => boolean;
  launchId?: string;
  /** A Cloud home woken from a sleep it was stopped for (server/cloud-power.ts): not a startup, so no "run on startup". */
  skipStartupRuns?: boolean;
  checks?: RoutineChecks;
  /** Where a routine's report goes on to (RoutineChain.handTo). */
  chainHost?: ChainHost;
  /** The computer woke and is not back on the network yet (server/wake-gate.ts): due runs wait, then each runs once. */
  heldAfterWake?: () => boolean; held?: (run: RoutineRun) => string | null; decorate?: (routine: Routine) => Partial<Routine>; /** How much earlier than its time a run may start (a Cloud home folding an "around" run into its wake). */ earlyMs?: (routine: Routine) => number;
}

export const WAKE_HORIZON_MS = 60 * 60_000;
export const ROUTINE_RESTARTED = "dusk bot restarted while this routine was running";
const MAX_RUNS = 2_000;
export class RoutineManager {
  private readonly file: string; private readonly disk: OwnedFile;
  private readonly now: () => number;
  private readonly options: RoutineManagerOptions;
  private routines: Routine[] = [];
  /** Written back unchanged on every save, so unrelated work never deletes a repairable row. */
  private unloadedRoutines: Routine[] = [];
  private runs: RoutineRun[] = [];
  private routineRequestReceipts: RoutineRequestReceipt[] = [];
  private webhookRunReceipts: EventRunReceipt[] = [];
  private timer: DueTimer | null = null;
  private startupRunsQueued = false;
  private startupLaunchId: string | undefined;
  private ticking = false;
  private closing = false;
  private ownerNotices: RoutineOwnerNotice[] = [];
  /** Why routines are held now (routine-holds.ts): a change between two of these pauses or frees routines. */
  private holds: RoutineHoldCause[] = [];
  private readonly failureFacts = new Map<string, RoutineFailureFacts>(); private readonly worked = new Set<string>();
  /** Saves are refused while unreadable, so an empty state never overwrites the file; malformedAttachments: a saved list failed to load, so no clear may trust attachmentPaths(). */
  private unreadable = false; private malformedAttachments = false;
  private frozenPending = false;
  private readonly bootedAt: number;
  private readonly checking = new Set<string>();

  constructor(options: RoutineManagerOptions) {
    this.options = options;
    this.file = options.file ?? join(DATA_DIR, "routines.json"); this.disk = new OwnedFile(this.file, { mode: 0o600 });
    this.now = options.now ?? Date.now;
    this.bootedAt = this.now();
    try {
      const text = readFileSync(this.file, "utf8"), disk = JSON.parse(text) as Partial<RoutineFile>; this.disk.loaded(text);
      if (disk === null || typeof disk !== "object" || Array.isArray(disk)) throw new Error("Invalid routines file");
      for (const key of ["routines", "runs", "routineRequestReceipts", "webhookRunReceipts"] as const) {
        if (key in disk && !Array.isArray(disk[key])) throw new Error(`Invalid routines file: ${key} is not a list`);
      }
      this.routines = Array.isArray(disk.routines) ? disk.routines.flatMap((routine) => {
        const loaded = loadRoutine(routine, this.now());
        if (!loaded) {
          console.warn(`routines: keeping ${String(routine.id)} on disk unscheduled; its schedule could not load`);
          this.unloadedRoutines.push(routine);
        }
        return loaded ? [loaded] : [];
      }) : [];
      this.runs = Array.isArray(disk.runs) ? disk.runs.map(loadRun) : []; this.malformedAttachments = attachmentsMalformed([...(disk.routines ?? []), ...(disk.runs ?? [])]);
      this.routineRequestReceipts = loadRequestReceipts(disk.routineRequestReceipts);
      this.webhookRunReceipts = loadEventReceipts(disk.webhookRunReceipts, this.runs, this.now());
      this.frozenPending = disk.frozenResultsCleared !== true;
      this.ownerNotices = loadOwnerNotices(disk.ownerNotices);
      this.holds = holdCauses(disk.holds);
      if (typeof disk.startupLaunchId === "string") this.startupLaunchId = disk.startupLaunchId;
    } catch (error) {
      this.routines = []; this.unloadedRoutines = []; this.runs = []; this.routineRequestReceipts = []; this.webhookRunReceipts = [];
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
        this.unreadable = true;
        // JSON.parse errors can echo a fragment of the input, so they never reach the log.
        const reason = error instanceof SyntaxError ? "invalid JSON"
          : error instanceof Error ? error.message : "unable to read routines";
        console.error(`routines: ignoring unreadable ${this.file}: ${reason}`);
      }
    }
    const cut: RoutineRun[] = [];
    for (const run of this.runs.filter((candidate) => candidate.status === "running" || candidate.status === "waiting")) {
      settleAsk(run, undefined, this.now());
      if (run.threadId && run.target === "bot" && this.options.hasPendingDelegations?.(run.threadId) === true) {
        this.wait(run, "Waiting for work it handed on to finish");
        continue;
      }
      if (!requeueOnce(run, "restarted", ROUTINE_RESTARTED, this.now())) {
        Object.assign(run, { status: "failed", error: ROUTINE_RESTARTED, failedFor: "restarted", attention: undefined, finishedAt: this.now() } satisfies Partial<RoutineRun>);
        if (run.target === "room-goal") run.goalStatus = "failed";
      }
      cut.push(cloneRun(run));
    }
    if (cut.length > 0) this.saveLater();
    for (const run of cut) {
      if (run.threadId) this.options.onRunCut?.(run);
      this.notifyRunChanged(run);
      if (run.status === "failed") this.options.onRunFailed?.(run);
    }
  }

  /** Files every saved routine and run names, unloaded rows too; null while routines.json is unreadable or a row's attachments are malformed, so nothing can clear them. */
  attachmentPaths(): string[] | null { return this.unreadable || this.malformedAttachments ? null : attachmentPathsOf([...this.routines, ...this.unloadedRoutines, ...this.runs]); }

  listRoutines(): Routine[] {
    return this.routines.map(routine => this.routineWithHealth(routine));
  }

  clearFrozenResultsThreads(): void {
    if (!this.frozenPending) return;
    for (const routine of this.routines) {
      if (routine.target === "bot" && routine.resultsThreadId !== undefined &&
        this.options.frozenResultsThread?.(routine.botId, routine.resultsThreadId)) delete routine.resultsThreadId;
    }
    this.frozenPending = false;
    this.saveLater();
  }
  /** A deleted conversation is no routine's destination any more: their next runs report where an unset one does. */
  forgetResultsThread(threadId: string): void { const moved = this.unreadable ? [] : this.routines.filter((routine) => routine.target === "bot" && routine.resultsThreadId === threadId); if (!moved.length) return; this.commitMutation(() => { for (const routine of moved) { delete routine.resultsThreadId; routine.updatedAt = Math.max(this.now(), routine.updatedAt + 1); } }); for (const routine of moved) this.emitRoutine(routine); }

  private routineWithHealth(routine: Routine): Routine {
    const outcomes = outcomesNewestFirst(this.runs, routine.id);
    const success = outcomes.findIndex(run => run.status === "completed");
    const failures = success < 0 ? outcomes.length : success;
    const { installedPackage: _installedPackage, ...visible } = cloneRoutine(routine);
    const warning = routineHostWarning(routine), week = weekRuns(this.runs, routine.id, this.now());
    return { ...visible, ...(failures ? { failureStreak: failures } : {}), ...(week ? { weekRuns: week } : {}), ...(warning ? { warning } : {}), strip: stripOf(this.runs, routine), ...this.options.decorate?.(routine) };
  }

  packageStamps(): Array<{ routineId: string; botId: string; enabled: boolean; stamp: RoutinePackageStamp }> {
    return this.routines.flatMap((routine) => routine.installedPackage
      ? [{ routineId: routine.id, botId: routine.botId, enabled: routine.enabled, stamp: structuredClone(routine.installedPackage) }]
      : []);
  }

  stampInstalledPackage(id: string, stamp: RoutinePackageStamp): boolean {
    const clean = loadInstalledPackage(stamp);
    if (!clean) throw new Error("Invalid routine package stamp");
    if (!this.routines.some((routine) => routine.id === id)) return false;
    this.commitMutation(() => {
      const routine = this.routines.find((candidate) => candidate.id === id)!;
      routine.installedPackage = clean;
    });
    return true;
  }

  wakeHold(horizonMs = WAKE_HORIZON_MS) { return wakeHoldOf(this.routines, this.runs, this.now(), horizonMs); } enabledHere(): number { return enabledHereOf(this.routines); }
  /** A Cloud home's sleep check (server/routine-due.ts). */
  hasActiveRuns(): boolean { return activeRunsOf(this.runs, this.now()); }
  nextDueAt(): number | null { return nextDueOf(this.routines, this.runs, this.now()); } /** The runs due in the next day, for a Cloud home's power report. */ upcoming() { return upcomingOf(this.routines, this.runs, this.now()); }
  /** trigger action=fail: the running run ends as failed with this reason when its turn ends well; false when it is not running. */
  failOnTurnEnd(runId: string, reason: string): boolean {
    const run = this.runs.find((candidate) => candidate.id === runId && ["running", "waiting"].includes(candidate.status));
    if (!run) return false;
    run.failReason = reason;
    this.saveLater();
    return true;
  }
  setNotes(routineId: string, notes: string): Routine | null { this.assertWritable(); const routine = this.routines.find((candidate) => candidate.id === routineId), text = notes.trim().slice(0, ROUTINE_NOTES_MAX); if (!routine) return null; this.commitMutation(() => { if (text) routine.notes = text; else delete routine.notes; }); return cloneRoutine(routine); }

  listRuns(from?: number, to?: number): RoutineRun[] {
    return this.runs
      .filter((r) => (from == null || r.scheduledFor >= from) && (to == null || r.scheduledFor <= to))
      .sort((a, b) => b.scheduledFor - a.scheduledFor)
      .map(cloneRun);
  }

  activeRunForBot(botId: string, { waiting = true } = {}): RoutineRun | null {
    const run = this.runs.find(
      (candidate) => candidate.botId === botId && (candidate.status === "running" || (waiting && candidate.status === "waiting")),
    );
    return run ? cloneRun(run) : null;
  }

  activeBotRunForBot(botId: string): RoutineRun | null {
    const run = this.runs.find(
      (candidate) => candidate.target === "bot" &&
        candidate.botId === botId &&
        ["running", "waiting"].includes(candidate.status),
    );
    return run ? cloneRun(run) : null;
  }

  routineRequestReceipt(requestId: string): RoutineRequestReceipt | null {
    const receipt = this.routineRequestReceipts.find((candidate) => candidate.requestId === requestId);
    return receipt ? { ...receipt } : null;
  }

  routineRequestReceiptOwners(): RoutineRequestOwner[] {
    return this.routineRequestReceipts.map(({ requestId, messageId, botId, threadId }) => ({
      requestId,
      messageId,
      botId,
      threadId,
    }));
  }

  /** Unsettled receipts are never count-evicted: an open card keeps its exactly-once recovery for its whole life. */
  forgetRoutineRequestReceipt(request: RoutineRequestCommit): boolean {
    const receipt = this.matchingRoutineRequestReceipt(request);
    if (!receipt) return false;
    const index = this.routineRequestReceipts.indexOf(receipt);
    this.commitMutation(() => {
      this.routineRequestReceipts.splice(index, 1);
    });
    return true;
  }

  forgetRoutineRequestReceiptsForThread(threadId: string): number {
    const kept = this.routineRequestReceipts.filter((receipt) => receipt.threadId !== threadId);
    const removed = this.routineRequestReceipts.length - kept.length;
    if (removed === 0) return 0;
    this.commitMutation(() => {
      this.routineRequestReceipts = kept;
    });
    return removed;
  }

  reconcileRoutineRequestReceipts(reachable: readonly RoutineRequestOwner[]): number {
    const keys = new Set(reachable.map(routineRequestOwnerKey));
    const kept = this.routineRequestReceipts.filter((receipt) => keys.has(routineRequestOwnerKey(receipt)));
    const removed = this.routineRequestReceipts.length - kept.length;
    if (removed === 0) return 0;
    this.commitMutation(() => {
      this.routineRequestReceipts = kept;
    });
    return removed;
  }

  isActiveThread(threadId: string): boolean {
    return this.runs.some(
      (run) => run.threadId === threadId && ["running", "waiting"].includes(run.status),
    );
  }

  runForThread(threadId: string): RoutineRun | null {
    const run = this.runs.findLast((candidate) => candidate.threadId === threadId && ["running", "waiting"].includes(candidate.status)) ??
      this.runs.findLast((candidate) => candidate.threadId === threadId && ranApart(candidate));
    return run ? cloneRun(run) : null;
  }

  noteReport(id: string, report: RoutineRunReport | undefined): RoutineRun | null {
    const run = this.runs.find((candidate) => candidate.id === id);
    if (!run) return null;
    if (report) run.report = report;
    else delete run.report;
    this.saveLater();
    this.emitRun(run);
    return cloneRun(run);
  }

  private carryOn(run: RoutineRun): void {
    const woken = carryOn(run, this.routines, this.options.chainHost, (input) => this.enqueueWebhook(input), this.now());
    if (woken) { this.saveLater(); queueMicrotask(() => this.tickInBackground()); }
  }

  create(input: RoutineInput, request?: RoutineRequestCommitFor<"create">): Routine {
    this.assertWritable();
    if (request) {
      const receipt = this.matchingRoutineRequestReceipt(request);
      if (receipt) {
        const committed = this.routines.find((routine) => routine.id === receipt.resultId);
        if (committed) return this.routineWithHealth(committed);
        throw new Error("This routine request was already applied");
      }
    }
    const at = this.now();
    const clean = sanitizeInput(input, at);
    clean.schedule = this.timedSchedule(clean.schedule);
    if (this.targetState(clean) === "missing") throw new Error(missingTargetMessage(clean.target));
    const nextRunAt = clean.enabled ? initialOccurrence(clean.schedule, at) : null;
    if (clean.schedule.type === "interval" && clean.enabled && nextRunAt === null) {
      throw new Error("This interval has no future runs. Choose a later end date or turn it off.");
    }
    const routine: Routine = {
      id: randomUUID(),
      ...clean,
      // Only a confirmed chat card supplies `request`: the calendar API cannot pick an arbitrary transcript.
      sourceThreadId: request?.threadId,
      nextRunAt,
      createdAt: at,
      updatedAt: at,
    };
    const discardResults = this.applyResultsInput(routine, input.resultsThreadId);
    if (routine.target === "bot" && input.resultsThreadId === undefined && routine.sourceThreadId) {
      const here = this.options.sourceResultsThread?.(routine);
      if (here) routine.resultsThreadId = here;
    }
    this.commitMutation(() => {
      this.routines.unshift(routine);
      if (request) this.rememberRoutineRequest(request, routine.id, at);
    }, discardResults);
    this.emitRoutine(routine);
    return this.routineWithHealth(routine);
  }

  /** Routines and runs another server holds, under their own ids: `apply` edits the lists, which are saved whole or not at all. */
  adopt(apply: (held: { routines: Routine[]; runs: RoutineRun[] }) => Routine[]): void { this.assertWritable(); let changed: Routine[] = []; this.commitMutation(() => { changed = apply({ routines: this.routines, runs: this.runs }); }); for (const routine of changed) this.emitRoutine(routine); }

  update(
    id: string,
    patch: Partial<RoutineInput>,
    request?: RoutineRequestCommitFor<"update" | "pause" | "resume">,
  ): Routine | null {
    this.assertWritable();
    if (request) {
      const receipt = this.matchingRoutineRequestReceipt(request);
      if (receipt) {
        const committed = this.routines.find((routine) => routine.id === receipt.resultId);
        return committed ? this.routineWithHealth(committed) : null;
      }
    }
    const routine = this.routines.find((r) => r.id === id);
    if (!routine) return null;
    const now = this.now();
    const clean = sanitizeInput({
      name: patch.name ?? routine.name,
      prompt: patch.prompt ?? routine.prompt,
      target: patch.target ?? routine.target,
      botId: patch.botId ?? routine.botId,
      groupId: Object.hasOwn(patch, "groupId") ? patch.groupId : routine.groupId,
      runOn: patch.runOn ?? routine.runOn, ...ownModelsPatch(patch, routine),
      enabled: patch.enabled ?? routine.enabled,
      schedule: patch.schedule ? mergeScheduleUpdate(routine.schedule, patch.schedule) : routine.schedule,
      durationMinutes: patch.durationMinutes ?? routine.durationMinutes,
      timeoutMinutes: Object.hasOwn(patch, "timeoutMinutes") ? patch.timeoutMinutes : routine.timeoutMinutes,
      catchUpMinutes: Object.hasOwn(patch, "catchUpMinutes") ? patch.catchUpMinutes : routine.catchUpMinutes,
      attachments: patch.attachments ?? routine.attachments,
      continuity: patch.continuity ?? routine.continuity,
      overlap: Object.hasOwn(patch, "overlap") ? patch.overlap : routine.overlap,
      runOnStartup: patch.runOnStartup ?? routine.runOnStartup,
      checks: Object.hasOwn(patch, "checks") ? patch.checks : checksAfterChainPatch(routine, patch),
      access: Object.hasOwn(patch, "access") ? patch.access : routine.access,
      deliver: Object.hasOwn(patch, "deliver") ? patch.deliver : routine.deliver, ...quietPatch(patch, routine),
      chain: Object.hasOwn(patch, "chain") ? patch.chain : routine.chain,
    }, now);
    clean.schedule = this.timedSchedule(clean.schedule, routine.id);
    // one whose bot or room is gone can still be paused or reworded; only pointing it somewhere or turning it on needs one
    const retargeted = clean.target !== routine.target || clean.botId !== routine.botId || clean.groupId !== routine.groupId;
    if ((retargeted || (clean.enabled && !routine.enabled)) && this.targetState(clean) === "missing") throw new Error(missingTargetMessage(clean.target));
    const scheduleChanged = JSON.stringify(clean.schedule) !== JSON.stringify(routine.schedule);
    const enabledChanged = clean.enabled !== routine.enabled;
    if (enabledChanged && clean.enabled && clean.schedule.type === "once" && clean.schedule.at <= now) throw new RoutineScheduleError("Its time has passed. Edit it to pick a new time.");
    const nextRunAt = !clean.enabled ? null : scheduleChanged || enabledChanged
      ? initialOccurrence(clean.schedule, now)
      : routine.nextRunAt;
    if (clean.schedule.type === "interval" && clean.enabled && nextRunAt === null) {
      throw new Error("This interval has no future runs. Choose a later end date or turn it off.");
    }
    const destination = { ...routine, ...clean };
    if (destination.botId !== routine.botId) delete destination.resultsThreadId;
    const discardResults = this.applyResultsInput(destination, patch.resultsThreadId);
    const changedRuns: RoutineRun[] = [];
    this.commitMutation(() => {
      Object.assign(routine, clean, {
        resultsThreadId: destination.resultsThreadId,
        nextRunAt,
        // updatedAt doubles as the confirmation cards' optimistic revision: keep it monotonic within one ms.
        updatedAt: Math.max(now, routine.updatedAt + 1),
      });
      if (patch.enabled !== undefined) delete routine.heldFor;
      if (!clean.continuity) delete routine.continuity;
      if (clean.overlap !== "queue") delete routine.overlap;
      if (!clean.runOnStartup) delete routine.runOnStartup;
      if (!clean.access) delete routine.access;
      if (!clean.deliver) delete routine.deliver; if (!clean.chain) delete routine.chain; dropQuietFields(routine, clean);
      if (!clean.checks) for (const key of ["checks", "checkedAt", "checkTrouble", "wakeAt"] as const) delete routine[key];
      if (Object.hasOwn(patch, "timeoutMinutes") && patch.timeoutMinutes == null) delete routine.timeoutMinutes;
      if (clean.catchUpMinutes === undefined) delete routine.catchUpMinutes; dropOwnModels(routine, clean);
      if (patch.enabled === false) {
        for (const run of this.runs) {
          if (run.routineId !== routine.id || run.status !== "queued") continue;
          run.status = "cancelled";
          run.attention = undefined;
          run.finishedAt = this.now();
          run.error = "The routine was paused before this run started";
          changedRuns.push(run);
        }
      } else if (scheduleChanged) {
        for (const run of this.runs) {
          if (run.routineId !== routine.id || run.status !== "queued" || run.retryAt === undefined) continue;
          if ((run.triggerSource ?? (run.manual ? "manual" : "schedule")) !== "schedule" || run.retried || run.attention) continue;
          delete run.retryAt;
          changedRuns.push(run);
        }
      }
      if (request) this.rememberRoutineRequest(request, routine.id, now);
    }, discardResults);
    for (const run of changedRuns) this.emitRun(run);
    this.emitRoutine(routine);
    return this.routineWithHealth(routine);
  }

  remove(id: string, request?: RoutineRequestCommitFor<"delete">): boolean {
    this.assertWritable();
    if (request && this.matchingRoutineRequestReceipt(request)) return true;
    const at = this.routines.findIndex((r) => r.id === id);
    if (at === -1) return false;
    const changedRuns: RoutineRun[] = [];
    // deleting a routine is how most people stop it, so a run still working stops with it
    const active = this.runs.filter((run) => run.routineId === id && (run.status === "running" || run.status === "waiting"));
    this.commitMutation(() => {
      this.routines.splice(at, 1);
      for (const run of this.runs) {
        if (run.routineId !== id) continue;
        if (run.status === "queued") {
          run.status = "cancelled";
          run.attention = undefined;
          run.finishedAt = this.now();
          changedRuns.push(run);
        } else if (!run.seenAt && isRoutineProblemRun(run)) {
          run.seenAt = this.now();
          changedRuns.push(run);
        }
      }
      if (request) this.rememberRoutineRequest(request, id, this.now());
    });
    for (const run of changedRuns) this.emitRun(run);
    for (const run of active) void this.cancelRun(run.id, ROUTINE_DELETED).catch(() => {});
    this.options.emit?.({ kind: "routine.deleted", routineId: id });
    return true;
  }

  /** A deleted bot's schedules go with it: each is removed, its unfinished runs stop, and its run history is dropped. */
  removeForBot(botId: string) {
    for (const routine of this.routines.filter((candidate) => candidate.botId === botId)) this.remove(routine.id);
    for (const run of this.runs) {
      if (run.botId !== botId || !["queued", "running", "waiting"].includes(run.status)) continue;
      run.status = "cancelled";
      if (run.target === "room-goal") run.goalStatus = "stopped";
      run.attention = undefined;
      run.finishedAt = this.now();
      run.error = "The assigned bot was deleted";
      this.emitRun(run);
      if (run.threadId && run.target === "room-goal") void this.options.interruptGoal?.(run.groupId, run.threadId).catch(() => {});
      else if (run.threadId) void this.options.interruptTurn?.(run.botId, run.threadId).catch(() => {});
    }
    const kept = this.runs.filter((run) => run.botId !== botId);
    if (kept.length !== this.runs.length) this.commitMutation(() => { this.runs = kept; });
  }

  disableForGroup(groupId: string) {
    let changed = false;
    for (const routine of this.routines) {
      if (routine.target !== "room-goal" || routine.groupId !== groupId || (!routine.enabled && !routine.heldFor)) continue;
      delete routine.heldFor;
      routine.enabled = false;
      routine.nextRunAt = null;
      routine.updatedAt = Math.max(this.now(), routine.updatedAt + 1);
      this.emitRoutine(routine);
      changed = true;
    }
    for (const run of this.runs) {
      if (
        run.target !== "room-goal" ||
        run.groupId !== groupId ||
        !["queued", "running", "waiting"].includes(run.status)
      ) continue;
      run.status = "cancelled";
      run.goalStatus = "stopped";
      run.attention = undefined;
      run.finishedAt = this.now();
      run.error = "The assigned room was deleted";
      this.emitRun(run);
      if (run.threadId) {
        void this.options.interruptGoal?.(groupId, run.threadId).catch(() => {});
      }
      changed = true;
    }
    if (changed) this.saveLater();
  }

  runNow(id: string, request?: RoutineRequestCommitFor<"run_now">, dryRun = false): RoutineRun | null {
    if (this.closing) return null;
    if (request) {
      const receipt = this.matchingRoutineRequestReceipt(request);
      if (receipt) {
        const committed = this.runs.find((run) => run.id === receipt.resultId);
        return committed ? cloneRun(committed) : null;
      }
    }
    const routine = this.routines.find((r) => r.id === id);
    if (!routine) return null;
    let run!: RoutineRun; const allocations: ResultsThreadAllocation[] = [];
    const previousDestination = routine.resultsThreadId;
    this.commitMutation(() => {
      run = this.newRun(routine, this.now(), true, allocations, request?.threadId ?? routine.sourceThreadId);
      if (request) run.sourceThreadId = request.threadId; if (dryRun) run.dryRun = true;
      if (request) this.rememberRoutineRequest(request, run.id, this.now());
    }, () => this.discardResultsThreads(allocations));
    if (routine.resultsThreadId !== previousDestination) this.emitRoutine(routine);
    this.emitRun(run);
    queueMicrotask(() => this.tickInBackground());
    return cloneRun(run);
  }

  /** trigger action=again: one more run of `routineId`, the routine the running `runId` works for, at `at`, within its limits. */ scheduleAgain(runId: string, routineId: string, at: number, perDay: number): AgainOutcome { const run = this.runs.find((one) => one.id === runId), routine = this.routines.find((one) => one.id === routineId); const refusal = this.closing ? { kind: "refused" as const, status: 503, error: "dusk bot is shutting down" } : againRefusal(run, routine, this.runs, perDay, this.now()); if (refusal) return refusal.kind === "already" ? { kind: "already", run: cloneRun(refusal.run) } : refusal; let next!: RoutineRun; const allocations: ResultsThreadAllocation[] = []; this.commitMutation(() => { next = Object.assign(this.newRun(routine!, at, false, allocations, run!.sourceThreadId), { retryAt: at, againOf: run!.id, againHops: (run!.againHops ?? 0) + 1 }); }, () => this.discardResultsThreads(allocations)); this.emitRun(next); return { kind: "set", run: cloneRun(next) }; }
  webhookRunReceipt(webhookId: string, deliveryId: string): { id: string } | null {
    const receipt = this.webhookRunReceipts.find((candidate) =>
      candidate.webhookId === webhookId && candidate.deliveryId === deliveryId &&
      candidate.acceptedAt >= this.now() - EVENT_RETRY_WINDOW_MS);
    if (receipt) return { id: receipt.runId };
    const active = this.runs.find((run) => run.webhookId === webhookId && run.deliveryId === deliveryId &&
      ["queued", "running", "waiting"].includes(run.status));
    return active ? { id: active.id } : null;
  }

  enqueueWebhook(input: {
    webhookId: string; webhookName: string; prompt: string; botId: string; runOn: RoutineRunOn; deliveryId: string; receivedAt: number;
    eventSource?: "app" | "wait" | "job" | "routine";
    /** Where the run reports, instead of the event's own results chat. */
    resultsThreadId?: string;
    chainHops?: number;
  }): { id: string } {
    this.assertWritable();
    const existing = this.webhookRunReceipt(input.webhookId, input.deliveryId);
    if (existing) return existing;
    if (this.options.botState(input.botId) === "missing") {
      throw Object.assign(new Error("The assigned MAUS no longer exists"), { status: 410 });
    }
    const run: RoutineRun = {
      id: randomUUID(), routineId: input.webhookId, routineName: input.webhookName, prompt: input.prompt, target: "bot",
      botId: input.botId, runOn: input.runOn, scheduledFor: input.receivedAt, status: "queued", manual: false,
      triggerSource: "webhook", webhookId: input.webhookId, deliveryId: input.deliveryId, attachments: [], createdAt: this.now(),
      resultsThreadId: input.resultsThreadId ?? this.options.eventResultsThread?.(input), ...(input.eventSource ? { eventSource: input.eventSource } : {}),
      ...(input.chainHops ? { chainHops: input.chainHops } : {}),
    };
    this.commitEvent(run, input.deliveryId, () => { this.runs.push(run); });
    return cloneRun(run);
  }

  /** Adds an outside event to its trigger's run that has not started yet, so a burst becomes one run. Null when there
   *  is no such run or `merge` declines (the run is full). */
  mergeIntoQueuedRun(webhookId: string, deliveryId: string, merge: (prompt: string) => string | null): { id: string } | null {
    this.assertWritable();
    const existing = this.webhookRunReceipt(webhookId, deliveryId);
    if (existing) return existing;
    const run = this.runs.findLast((candidate) => candidate.webhookId === webhookId && candidate.status === "queued" && !candidate.threadId);
    const merged = run?.prompt === undefined ? null : merge(run.prompt);
    if (!run || merged === null) return null;
    const before = run.prompt;
    this.commitEvent(run, deliveryId, () => { run.prompt = merged; }, () => { run.prompt = before; });
    return { id: run.id };
  }

  private commitEvent(run: RoutineRun, deliveryId: string, apply: () => void, revert?: () => void): void {
    const previousReceipts = this.webhookRunReceipts;
    const receipts = previousReceipts.filter((receipt) => receipt.acceptedAt >= this.now() - EVENT_RETRY_WINDOW_MS);
    // Never evict a promised retry identity to admit fresh work.
    if (receipts.length >= MAX_EVENT_RECEIPTS) throw Object.assign(new Error("Webhook retry history is full; try again later"), { status: 429 });
    receipts.push({ webhookId: run.webhookId!, deliveryId, runId: run.id, acceptedAt: this.now() });
    const previousRuns = this.runs.slice();
    apply();
    this.webhookRunReceipts = receipts;
    try { this.save(); }
    catch (error) {
      // Keep the live run objects tick() may be awaiting, not cloned snapshots.
      this.runs = previousRuns;
      this.webhookRunReceipts = previousReceipts;
      revert?.();
      throw error;
    }
    this.emitRun(run);
    queueMicrotask(() => this.tickInBackground());
  }

  activeWebhookRunCount(webhookId: string): number {
    return this.runs.filter(
      (run) => run.webhookId === webhookId && ["queued", "running", "waiting"].includes(run.status),
    ).length;
  }

  cancelQueuedWebhook(webhookId: string, message: string): void {
    let changed = false;
    for (const run of this.runs) {
      if (run.webhookId !== webhookId || run.status !== "queued") continue;
      run.status = "cancelled";
      run.attention = undefined;
      run.finishedAt = this.now();
      run.error = message.slice(0, 500);
      this.emitRun(run);
      changed = true;
    }
    if (changed) this.saveLater();
  }

  async cancelRun(id: string, reason?: string): Promise<RoutineRun | null> {
    const run = this.runs.find((r) => r.id === id);
    if (!run || !["queued", "running", "waiting"].includes(run.status)) return null;
    const started = run.status !== "queued";
    run.status = "cancelled";
    if (run.target === "room-goal") run.goalStatus = "stopped";
    run.attention = undefined;
    run.finishedAt = this.now();
    if (reason) run.error = reason;
    this.saveLater();
    this.emitRun(run);
    if (run.threadId && started) {
      if (run.target === "room-goal") {
        await this.options.interruptGoal?.(run.groupId, run.threadId).catch(() => {});
      } else {
        await this.options.interruptTurn?.(run.botId, run.threadId).catch(() => {});
      }
    }
    queueMicrotask(() => this.tickInBackground());
    return cloneRun(run);
  }

  markSeen(id: string): RoutineRun | null {
    const run = this.runs.find((r) => r.id === id);
    if (!run) return null;
    if (!run.seenAt) {
      run.seenAt = this.now();
      this.saveLater();
      this.emitRun(run);
    }
    return cloneRun(run);
  }

  markAllSeen(visible: (run: RoutineRun) => boolean = () => true): RoutineRun[] {
    const due = (run: RoutineRun) => !run.seenAt && isRoutineProblemRun(run) && visible(run);
    if (!this.runs.some(due)) return [];
    const stampAt = this.now();
    const updated: RoutineRun[] = [];
    this.commitMutation(() => {
      for (const run of this.runs.filter(due)) {
        run.seenAt = stampAt;
        updated.push(run);
      }
    });
    for (const run of updated) this.emitRun(run);
    return updated.map(cloneRun);
  }

  /** The computer's clock moved to another time zone (a Cloud took its owner's): a daily or weekly time, or an interval
   * kept to some days or hours, now falls at another instant. A cron rule names its own zone, a one-time run is an
   * instant and a plain interval counts elapsed time, so those keep theirs. Returns how many moved. */
  rescheduleLocalTimes(): number {
    const now = this.now();
    const moved = this.routines.filter((routine) => {
      const local = routine.schedule.type === "daily" || (routine.schedule.type === "interval" && intervalHasRestrictions(routine.schedule));
      if (!routine.enabled || routine.nextRunAt == null || !local) return false;
      const next = nextOccurrence(routine.schedule, now);
      if (next === routine.nextRunAt) return false;
      routine.nextRunAt = next;
      return true;
    });
    if (moved.length) this.saveLater();
    for (const routine of moved) this.emitRoutine(routine);
    return moved.length;
  }

  /** The engines' reset times changed: each limit-reset routine that is on takes its engine's new time. */
  retimeLimitResets(): number {
    const moved = this.routines.filter((routine) => {
      if (!routine.enabled || routine.schedule.type !== "limit_reset") return false;
      const schedule = this.timedSchedule(routine.schedule, routine.id);
      if (schedule.type !== "limit_reset" || (schedule.at === routine.schedule.at && schedule.at === routine.nextRunAt)) return false;
      routine.schedule = schedule;
      routine.nextRunAt = schedule.at;
      return true;
    });
    if (moved.length) this.saveLater();
    for (const routine of moved) this.emitRoutine(routine);
    return moved.length;
  }

  /** Moves only the next run to `until`; the runs after it keep their schedule. A limit-reset routine has no time to move. */
  /** Why routines wait now (routine-holds.ts). Returns the causes that began and paused a routine, for one line to the owner. */
  holdFor(causes: readonly RoutineHoldCause[]): RoutineHoldCause[] {
    const after = holdCauses(causes);
    if (this.unreadable || after.join() === this.holds.join()) return [];
    let held: AppliedHolds<Routine, RoutineRun> | undefined;
    this.commitMutation(() => { held = applyHolds(this.routines, this.runs, this.holds, after, this.now(), initialOccurrence); this.holds = after; });
    for (const run of held!.cancelled) this.emitRun(run);
    for (const routine of [...held!.paused, ...held!.resumed]) this.emitRoutine(routine);
    return held!.paused.length ? held!.began : [];
  }

  /** Moves the next run to `until`: later only, or with `sooner` earlier only. */
  deferNextRun(id: string, until: number, sooner = false): Routine | null {
    const routine = this.routines.find((candidate) => candidate.id === id);
    if (!routine) return null;
    if (!routine.enabled || routine.nextRunAt === null || (sooner ? routine.nextRunAt <= until : routine.nextRunAt >= until) || routine.schedule.type === "limit_reset") return this.routineWithHealth(routine);
    this.commitMutation(() => {
      if (routine.schedule.type === "once") routine.schedule = { type: "once", at: until };
      routine.nextRunAt = until;
    });
    this.emitRoutine(routine);
    return this.routineWithHealth(routine);
  }

  private timedSchedule(schedule: RoutineSchedule, routineId?: string, ranFor?: number): RoutineSchedule {
    if (schedule.type !== "limit_reset") return schedule;
    const last = ranFor ?? (routineId ? this.runs.findLast((run) => run.routineId === routineId && run.triggerSource === "schedule")?.scheduledFor : undefined);
    return { ...schedule, at: limitResetOccurrence(this.options.limitResetAt?.(schedule.engine) ?? null, last) };
  }

  get isTicking(): boolean { return this.ticking; }
  lookAgain(): void { this.timer?.poke(); } threadFreed(threadId: string): void { if (wakeBusyWaits(this.runs, threadId, this.now())) { this.saveLater(); this.timer?.poke(); } }
  private tickInBackground(): void { this.tick().catch((error) => console.error("routines: a scheduler pass failed", error)); }

  start() {
    if (this.closing || this.timer) return;
    if (!this.startupRunsQueued) this.startupRunsQueued = this.queueStartupRuns();
    this.timer = startDueTimer({ run: () => this.tick(), now: this.now, onError: (error) => console.error("routines: a scheduler pass failed", error),
      next: () => schedulerDueOf(this.routines, this.runs, this.now(), this.bootedAt + CHECK_BOOT_HOLD_MS, (routine) => this.targetState(routine) === "missing", this.options.earlyMs) });
  }

  stop() { this.timer?.stop(); this.timer = null; }

  /** Before a restart for stuck work (server/stuck-work.ts): runs still running fail for good, never started again, as their work may have gone out. */
  failRunningForRestart(message: string): number { const running = this.runs.filter((run) => run.status === "running"); for (const run of running) this.failRun(run, message, "failed", null, "stalled"); if (running.length) this.save(); return running.length; }

  /** At shutdown: a run whose turn the shutdown cuts stays running on disk, for the next start to pick up once. */
  close() {
    this.closing = true;
    this.stop();
  }

  private queueStartupRuns(): boolean {
    if (this.options.skipStartupRuns) return true;
    const launchId = this.options.launchId;
    if (launchId !== undefined && launchId === this.startupLaunchId) return true;
    const now = this.now();
    const flagged = this.routines.filter((routine) =>
      routine.enabled && routine.runOnStartup && routine.schedule.type !== "once" &&
      (routine.schedule.type !== "interval" || routine.schedule.endsAt === undefined || now <= routine.schedule.endsAt));
    const marked = flagged.filter((routine) =>
      !(routine.nextRunAt != null && routine.nextRunAt <= now && now - routine.nextRunAt <= catchUpMsOf(routine)) &&
      !this.runs.some((run) => run.routineId === routine.id && ["queued", "running", "waiting"].includes(run.status)));
    if (marked.length === 0 && launchId === undefined) return true;
    const previousLaunchId = this.startupLaunchId;
    const runs: RoutineRun[] = [];
    const allocations: ResultsThreadAllocation[] = [];
    try {
      this.commitMutation(() => {
        if (launchId !== undefined) this.startupLaunchId = launchId;
        for (const routine of marked) {
          const run = this.newRun(routine, now, false, allocations);
          run.triggerSource = "startup";
          runs.push(run);
          if (routine.nextRunAt != null && routine.nextRunAt <= now) this.advancePastOccurrence(routine, now, routine.nextRunAt);
        }
      }, () => {
        this.startupLaunchId = previousLaunchId;
        this.discardResultsThreads(allocations);
      });
    } catch (error) {
      console.error("routines: could not queue startup runs", error);
      return false;
    }
    for (const routine of marked) this.emitRoutine(routine);
    for (const run of runs) this.emitRun(run);
    return true;
  }

  async tick(): Promise<void> {
    if (this.closing || this.ticking) return;
    this.ticking = true;
    try {
      const now = this.now();
      for (const run of this.runs) { const stop = stopDue(run, now); if (stop) await this.stopRun(run, stop.detail, stop.status); }
      removeSpentOnce(this.routines, this.runs, now, (id) => this.remove(id));
      if (this.options.heldAfterWake?.()) return;
      const isDue = (routine: Routine) => !this.closing && routine.enabled && this.targetState(routine) !== "missing" && (!routine.checks
        ? routine.nextRunAt != null && routine.nextRunAt - (this.options.earlyMs?.(routine) ?? 0) <= now
        : now >= this.bootedAt + CHECK_BOOT_HOLD_MS && [routine.nextRunAt, routine.wakeAt].some((at) => at != null && at <= now));
      // An unanswered wait gives way to its routine's next occurrence, which would otherwise be skipped behind it.
      for (const routine of this.routines.filter(isDue)) {
        if (routine.checks || runsOnce(routine.schedule) || now - routine.nextRunAt! > catchUpMsOf(routine)) continue;
        const stale = this.runs.filter((run) => run.routineId === routine.id && supersededBy(routine.nextRunAt!, run, this.options.handedOffWorkLive));
        for (const run of stale) await this.cancelRun(run.id, ROUTINE_SUPERSEDED);
      }
      const dueRoutines = this.routines.filter(isDue);
      const scheduledRuns: RoutineRun[] = [];
      const allocations: ResultsThreadAllocation[] = [];
      const checks: Array<{ id: string; hold?: CheckHold; scheduled: boolean }> = [];
      if (dueRoutines.length > 0) {
        this.commitMutation(() => {
          for (const routine of dueRoutines) {
            // A routine with checks never misses: however late, one check reads everything since the last.
            if (routine.checks) {
              if (!this.checking.has(routine.id)) checks.push({ id: routine.id, hold: checkHold(this.runs, routine.id, now), scheduled: routine.nextRunAt != null && routine.nextRunAt <= now });
              if (routine.nextRunAt != null && routine.nextRunAt <= now) this.advancePastOccurrence(routine, now, routine.nextRunAt);
              delete routine.wakeAt;
              continue;
            }
            const pendingAt = routine.nextRunAt!;
            const late = now - pendingAt, catchUpMs = catchUpMsOf(routine);
            const scheduledFor = routine.schedule.type === "interval" && late <= catchUpMs
              ? latestIntervalOccurrence(routine.schedule, now) ?? pendingAt
              : pendingAt;
            const overlapping = !runsOnce(routine.schedule) && this.runs.some(
              (run) => run.routineId === routine.id && ["queued", "running", "waiting"].includes(run.status) && !(run.againOf && (run.retryAt ?? 0) > now),
            );
            const scheduledQueued = this.runs.some(run => run.routineId === routine.id && run.status === "queued" && !run.againOf &&
              (run.triggerSource ?? (run.manual ? "manual" : "schedule")) === "schedule");
            if (!overlapping || (routine.overlap === "queue" && !scheduledQueued)) {
              const run = this.newRun(routine, scheduledFor, false, allocations);
              // A reset is a state, not a moment: it still holds however late the computer wakes.
              if (late > catchUpMs && routine.schedule.type !== "limit_reset") {
                Object.assign(run, { status: "missed", finishedAt: now, error: missedError(routine), failedFor: "missed" } satisfies Partial<RoutineRun>);
              }
              scheduledRuns.push(run);
            } else {
              const waiting = this.runs.find((run) => run.routineId === routine.id && run.status === "waiting" && run.waitingSince !== undefined);
              // Once per wait, an occurrence skipped behind it leaves a missed receipt, so the owner is told.
              if (waiting && skipNeedsNotice(scheduledFor, waiting.waitingSince!, routine.lastSkippedAt)) {
                const missed = this.newRun(routine, scheduledFor, false, allocations);
                missed.status = "missed";
                missed.finishedAt = now;
                Object.assign(missed, { error: ROUTINE_SKIPPED_WHILE_WAITING, failedFor: "unanswered" });
                scheduledRuns.push(missed);
              }
              routine.skippedRuns = Math.min(Number.MAX_SAFE_INTEGER, (routine.skippedRuns ?? 0) + 1);
              routine.lastSkippedAt = scheduledFor;
            }
            this.advancePastOccurrence(routine, now, scheduledFor);
          }
        }, () => this.discardResultsThreads(allocations));
      }
      // Publish only after the scheduler batch is durable: reporting may persist transcript cards.
      for (const routine of dueRoutines) this.emitRoutine(routine);
      for (const run of scheduledRuns) this.emitRun(run);
      for (const run of scheduledRuns) {
        if (run.status === "missed") this.options.onRunFailed?.(cloneRun(run));
      }
      for (const { id, hold, scheduled } of checks) this.runChecks(id, hold, undefined, scheduled).catch((error) => console.error(`routines: the checks of ${id} failed`, error));

      // Oldest first, by id: a rollback across awaits can replace the run objects, and the array with them.
      let indexed: RoutineRun[] | null = null, byId = new Map<string, RoutineRun>();
      for (const id of this.runs.map((run) => run.id)) {
        if (this.closing) return;
        if (indexed !== this.runs) [indexed, byId] = [this.runs, new Map(this.runs.map((run) => [run.id, run]))];
        const run = byId.get(id);
        if (!run || run.status !== "queued" || (run.retryAt ?? 0) > now) continue;
        const triggerSource = run.triggerSource ?? (run.manual ? "manual" : "schedule");
        const definition = triggerSource === "schedule"
          ? this.routines.find((routine) => routine.id === run.routineId)
          : undefined;
        if (definition?.schedule.type === "interval" && !run.againOf) {
          const decision = intervalDispatch(definition.schedule, now);
          let changed = false;
          if (decision.latest !== null && decision.latest > run.scheduledFor) { run.scheduledFor = decision.latest; changed = true; }
          if (decision.kind === "ended") { this.failRun(run, "The routine ended before this scheduled run could start", "missed", undefined, "missed"); continue; }
          if (decision.kind === "wait" && run.retryAt !== decision.retryAt) { run.retryAt = decision.retryAt; changed = true; }
          if (changed) { this.saveLater(); this.emitRun(run); }
          if (decision.kind === "wait") continue;
        }
        const checked = triggerSource === "webhook" || run.checkKey || run.againOf ? undefined : this.routines.find((routine) => routine.id === run.routineId && routine.checks);
        if (checked) {
          this.runChecks(checked.id, checkHold(this.runs, checked.id, now, run.id), run.id).catch((error) => console.error(`routines: the checks of ${checked.id} failed`, error));
          continue;
        }
        const sameRoutineWorking = triggerSource === "schedule" && this.runs.some(other =>
          other.id !== run.id && other.routineId === run.routineId && ["running", "waiting"].includes(other.status));
        const joined = run.threadId || (run.target === "room-goal" ? null : this.options.joinConversation?.(run)) || null;
        const waitsForChat = joined !== null && joinedChatTaken(this.runs, run, joined, this.options.chatBusy) && waitForChat(run, joined);
        const state = sameRoutineWorking || waitsForChat ? "busy" : this.targetState(run);
        if (state === "busy") {
          if (run.deferredAt == null) {
            run.deferredAt = now;
            this.saveLater();
            this.emitRun(run);
          }
          if (run.deferredNoticeAt == null && !run.checkKey && now - run.deferredAt >= ROUTINE_DEFERRAL_NOTICE_MS) {
            run.deferredNoticeAt = now;
            this.saveLater();
            this.emitRun(run);
            this.options.onRunDeferred?.(cloneRun(run));
          }
          continue;
        }
        if (state === "missing") {
          this.failRun(run, missingTargetMessage(run.target));
          continue;
        }
        const held = this.options.held?.(run); if (held) { this.failRun(run, held, "missed", null, "held"); continue; }
        const startedAt = this.now();
        const suffix = ` · ${new Date(startedAt).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}`;
        const title = `${run.routineName.slice(0, 80 - suffix.length).trimEnd()}${suffix}`;
        const task = joined
          ? { threadId: joined }
          : run.target === "room-goal"
          ? run.groupId
            ? this.options.createGoalTask?.(run.groupId, title) ?? null
            : this.options.createTask(run.botId, title, run)
          : this.options.createTask(run.botId, title, run);
        if (!task) {
          this.failRun(run, run.target === "room-goal"
            ? "Could not create a room task for this goal"
            : "Could not create a task for this run");
          continue;
        }
        Object.assign(run, { threadId: task.threadId, startedAt, status: "running", ...(joined && !run.threadId && run.target === "bot" ? { resultsThreadId: joined } : {}) } satisfies Partial<RoutineRun>);
        try { this.save(); } catch (error) { Object.assign(run, { status: "queued", startedAt: undefined } satisfies Partial<RoutineRun>); throw error; }
        this.emitRun(run);
        try {
          const prompt = run.prompt ?? this.routines.find((r) => r.id === run.routineId)?.prompt;
          if (!prompt) {
            this.failStarted(run.id, "The routine was deleted before it could start", { cause: "refused" });
            continue;
          }
          const triggerSource = run.triggerSource ?? (run.manual ? "manual" : "schedule");
          if (run.target === "room-goal") {
            if (!this.options.startGoal) {
              this.failStarted(run.id, "Room goal routines are unavailable");
              continue;
            }
            await this.options.startGoal(run.groupId, task.threadId, prompt, run.botId, run.id, (message) => this.failStarted(run.id, message, { cause: "refused" }));
          } else if (run.scriptOnly) { this.postRun(run, task.threadId); } else {
            const execution = composeExecutionPrompt({ id: run.routineId, name: run.routineName, trigger: triggerSource, runOn: run.runOn ?? "maus", dryRun: run.dryRun }, prompt, run.attachments, continuityCarry(run, this.routines, this.runs), run.retried, routineMemory(run, this.routines, this.runs),
              triggerSource === "webhook" ? [] : chainReads(this.routines.find((routine) => routine.id === run.routineId), this.routines, this.runs), routineRunContext(run, this.routines.find((routine) => routine.id === run.routineId), this.runs, this.options.routineChat));
            await this.options.startTurn(run.botId, task.threadId, execution, run.runOn ?? "maus", triggerSource, (message) => this.failStarted(run.id, message, { cause: "dispatch" }));
          }
        } catch (error) {
          this.failStarted(run.id, error instanceof Error ? error.message : String(error), dispatchRefusal(error));
        }
      }
    } finally {
      this.ticking = false;
    }
  }

  /** Runs a routine's checks: what needs the AI becomes one run, or fills `manual`, the queued run the person started.
   * Nothing new leaves no run behind a scheduled check, and a quiet completed one behind a manual check. */
  private async runChecks(routineId: string, hold: CheckHold | undefined, manual?: string, scheduled = false): Promise<void> {
    const hook = this.options.checks, key = manual ?? routineId, routine = this.routines.find((candidate) => candidate.id === routineId);
    if (this.closing || !hook || !routine || this.checking.has(key)) return;
    const revision = routine.updatedAt;
    this.checking.add(key);
    let result: RoutineCheckResult;
    try {
      result = await hook.check(cloneRoutine(routine), { manual: manual !== undefined, ...(hold ? { hold } : {}), ...(scheduled ? { scheduled } : {}), ...(this.runs.find((run) => run.id === manual)?.dryRun ? { dryRun: true as const } : {}) });
    } catch (error) {
      console.error(`routines: the checks of ${routineId} failed`, error);
      result = { trouble: "The checks could not run; they try again at the next check." };
    } finally {
      this.checking.delete(key);
    }
    const current = this.routines.find((candidate) => candidate.id === routineId);
    const queued = manual === undefined ? undefined : this.runs.find((run) => run.id === manual && run.status === "queued");
    if (this.closing || !current?.checks || (manual === undefined ? !current.enabled : !queued)) {
      if (result.run) hook.release(result.run.key);
      return;
    }
    if (current.updatedAt !== revision) {
      if (result.run) hook.release(result.run.key);
      return this.runChecks(routineId, hold, manual, scheduled);
    }
    const allocations: ResultsThreadAllocation[] = [];
    let run: RoutineRun | undefined;
    try {
      this.commitMutation(() => {
        for (const field of ["wakeAt", "checkTrouble"] as const) delete current[field];
        Object.assign(current, result.wakeAt === undefined ? {} : { wakeAt: result.wakeAt }, result.trouble ? { checkTrouble: result.trouble.slice(0, 300) } : {},
          result.trouble || result.run ? {} : { checkedAt: this.now() }, manual === undefined ? { ticks: nextTicks(current, result, this.now()) } : {});
        if (result.run) {
          run = queued ?? this.newRun(current, this.now(), false, allocations);
          if (queued) Object.assign(run, routineRunDefinition(current), {
            timeoutMinutes: current.timeoutMinutes,
            resultsThreadId: resolveRoutineResultsThread(current, this.options.resolveResultsThread, allocations, this.now()),
          });
          if (run.timeoutMinutes === undefined) delete run.timeoutMinutes;
          Object.assign(run, { prompt: result.run.prompt, checkKey: result.run.key }, result.run.post === undefined ? {} : { post: result.run.post, scriptOnly: true as const },
            result.run.hops ? { chainHops: result.run.hops } : {});
        } else if (queued && !result.trouble) {
          Object.assign(queued, { status: "completed", output: "Nothing new since the last check", report: { state: "quiet" }, finishedAt: this.now() } satisfies Partial<RoutineRun>);
        }
      }, () => this.discardResultsThreads(allocations));
    } catch (error) {
      if (result.run) hook.release(result.run.key);
      return console.error(`routines: could not save the checks of ${routineId}`, error);
    }
    this.emitRoutine(current);
    if (queued && !result.run && result.trouble) this.failRun(queued, result.trouble);
    else if (run ?? queued) this.emitRun((run ?? queued)!);
    if (run) queueMicrotask(() => this.tickInBackground());
  }

  handleRuntimeEvent(event: RuntimeEvent): RoutineRun | null {
    const run = this.runs.find((r) => r.threadId === event.threadId && r.status === "running") ?? this.runs.find((r) => r.threadId === event.threadId && r.status === "waiting");
    if (!run || (run.target === "bot" && run.status === "waiting" && !run.asked && this.options.routineTurn?.(event.threadId) === false)) return null;
    if (event.type === "turn.started" || event.type === "turn.completed") settleAsk(run, undefined, this.now());
    // A room goal's orchestrator owns its result (finishGoalRun); a member's completion is intermediate.
    if (
      run.target === "room-goal" &&
      (
        run.goalStatus === "needs-input" || run.goalStatus === "paused" ||
        event.type === "turn.completed" || (event.type === "item.completed" && event.itemType === "assistant_text")
      )
    ) return null;
    if (event.type === "turn.started") {
      run.status = "running";
      run.attention = undefined;
    } else if (event.type === "request.opened") {
      this.wait(run, waitingFor(openAsk(run, event, this.now())));
    } else if (event.type === "request.resolved") {
      if (!matchesAsk(run, event)) return null;
      const unanswered = settleAsk(run, event, this.now());
      if (unanswered) {
        void this.stopRun(run, unanswered, "stopped");
        return cloneRun(run);
      }
      this.waitOrRun(run);
    } else if (event.type === "item.completed" && event.itemType === "assistant_text") {
      run.output = redactSecretsInText(event.text).trim().slice(0, 2_000);
    } else if (event.type === "runtime.error") {
      run.error = redactSecretsInText(withoutEchoedPrompt(event.message)).slice(0, 500);
      this.failureFacts.set(run.id, engineFacts(event));
    } else if (event.type === "turn.completed") {
      if (this.closing && (!event.ok || event.stopReason === "cancelled" || event.stopReason === "interrupted")) return null;
      if (event.cost != null) run.cost = (run.cost ?? 0) + event.cost;
      if (event.denials?.length) run.denials = [...new Set([...(run.denials ?? []), ...event.denials])];
      const failReason = run.failReason, silent = silentEnd(run, event.stopReason, this.worked.delete(run.id));
      delete run.failReason;
      if (silent === "again" && requeueOnce(run, "provider", routineFailure(run.error, event.stopReason), this.now())) { this.failureFacts.delete(run.id); this.saveLater(); this.emitRun(run); queueMicrotask(() => this.tickInBackground()); return cloneRun(run); }
      if (!event.ok && !silent) {
        this.settleFailure(run, routineFailure(run.error, event.stopReason), { ...this.failureFacts.get(run.id), stopReason: event.stopReason });
        return cloneRun(run);
      }
      this.failureFacts.delete(run.id);
      if (failReason) { this.failRun(run, failReason, "failed", undefined, "bot_failed"); queueMicrotask(() => this.tickInBackground()); return cloneRun(run); }
      const waitsOnTeammates = this.options.hasPendingDelegations?.(event.threadId) === true, handoffRefused = waitsOnTeammates ? null : this.options.refusedHandoff?.(event.threadId);
      if (handoffRefused) { this.failRun(Object.assign(run, { partial: Boolean(run.output) || undefined }), handoffRefused); queueMicrotask(() => this.tickInBackground()); return cloneRun(run); }
      if (waitsOnTeammates) this.wait(run, "Waiting for work it handed on to finish");
      else { Object.assign(run, { status: "completed", attention: undefined, finishedAt: this.now() } satisfies Partial<RoutineRun>); this.ownerNotices = this.ownerNotices.filter((notice) => notice.botId !== run.botId); }
      run.error = undefined;
    } else { if (event.type === "item.completed" && event.itemType === "tool") this.worked.add(run.id); return null; }
    this.saveLater();
    this.emitRun(run);
    if (event.type === "turn.completed") queueMicrotask(() => this.tickInBackground());
    if (event.type === "turn.completed" && run.status === "completed" && run.target === "bot") this.carryOn(run);
    return cloneRun(run);
  }

  /** A run whose script wrote its reply: posted with no AI turn, and complete like a turn that said it. A failed script,
   * or a text lost to a restart, fails it directly: never engine recovery, never a retry into a turn. */
  private postRun(run: RoutineRun, threadId: string): void {
    const text = run.post; delete run.post;
    if (typeof text !== "string" || !this.options.postReply) { this.failRun(run, typeof text !== "string" ? text?.error ?? ROUTINE_RESTARTED : "This server cannot post a script's output as a reply", "failed", undefined, typeof text === "string" || text ? "script" : "restarted"); return queueMicrotask(() => this.tickInBackground()); }
    Object.assign(run, { status: "completed", output: redactSecretsInText(text).trim().slice(0, 2_000), attention: undefined, error: undefined, finishedAt: this.now() } satisfies Partial<RoutineRun>);
    try { this.options.postReply(run.botId, threadId, text, cloneRun(run)); } catch (error) { return this.rejectResult(run.id, error instanceof Error ? error.message : String(error)); }
    this.ownerNotices = this.ownerNotices.filter((notice) => notice.botId !== run.botId); this.saveLater(); this.emitRun(run); queueMicrotask(() => this.tickInBackground());
    this.carryOn(run);
  }

  /** A completed run whose answer its consumer could not use: it fails like any run, so its items go back. */
  rejectResult(id: string, why: string): void {
    const run = this.runs.find((candidate) => candidate.id === id && candidate.status === "completed");
    if (run) this.failRun(run, why);
  }

  /** The person wrote in this conversation, which answers the question a run there waits on. */
  personWrote(threadId: string): void {
    const run = this.runs.find((candidate) => candidate.threadId === threadId && candidate.status === "waiting");
    if (!run || !answeredInChat(run, this.now())) return;
    this.waitOrRun(run);
    this.saveLater();
    this.emitRun(run);
  }

  failThread(threadId: string, message: string, facts: RoutineFailureFacts = {}) {
    const run = this.runs.find((r) => r.threadId === threadId && r.status === "running") ?? this.runs.find((r) => r.threadId === threadId && r.status === "waiting");
    if (run) this.settleFailure(run, message, facts);
  }
  private failStarted(id: string, message: string, facts: RoutineFailureFacts = {}) { const run = this.runs.find((r) => r.id === id && ["running", "waiting"].includes(r.status)); if (run) this.settleFailure(run, message, facts); }

  private settleFailure(run: RoutineRun, failure: string, facts: RoutineFailureFacts) {
    this.failureFacts.delete(run.id);
    if (this.closing) return;
    const held = facts.limit !== undefined || facts.limitResetsAt !== undefined ? facts.limit ?? "engine" : facts.stopReason === "auth_required" ? "signed-out" : undefined, backupReady = held !== undefined && this.options.limitBackup?.(run.botId, held, run.threadId) === true;
    const recovery = recoverRun(run, failure, { ...facts, ...(backupReady ? { backupReady } : {}) }, this.now(), this.ownerNotices);
    if (!recovery.queued) this.failRun(Object.assign(run, { partial: (facts.partial && Boolean(run.output)) || undefined }), recovery.error, "failed", recovery.alert, recovery.failedFor);
    else {
      this.saveLater();
      this.emitRun(run);
      if (recovery.alert) this.options.onRunDeferred?.(cloneRun(run), recovery.alert);
    }
    queueMicrotask(() => this.tickInBackground());
  }

  finishGoalRun(runId: string, status: GroupGoalRunStatus, detail: string): RoutineRun | null {
    const run = this.runs.find(
      (candidate) => candidate.id === runId &&
        candidate.target === "room-goal" &&
        ["running", "waiting"].includes(candidate.status),
    );
    if (!run || status === "working") return null;
    const safeDetail = redactSecretsInText(detail).trim();
    run.goalStatus = status;
    if (status === "failed" || status === "blocked" || status === "limit-reached") {
      this.failRun(
        run,
        safeDetail ||
          (status === "limit-reached" ? "The room goal reached its turn limit" : "The room goal is blocked"),
      );
    } else if (status === "needs-input" || status === "paused") {
      this.wait(run, safeDetail.slice(0, 500) || (status === "paused" ? "The room goal is paused" : "The team needs your input"));
      run.error = undefined;
      this.saveLater();
      this.emitRun(run);
    } else {
      run.status = status === "stopped" ? "cancelled" : "completed";
      run.attention = undefined;
      run.finishedAt = this.now();
      run.error = undefined;
      if (status !== "stopped") run.output = safeDetail.slice(0, 2_000) || undefined;
      this.saveLater();
      this.emitRun(run);
    }
    queueMicrotask(() => this.tickInBackground());
    return cloneRun(run);
  }

  private waitOrRun(run: RoutineRun) {
    if (run.asked) this.wait(run, waitingFor(run.asked)); else Object.assign(run, { status: "running", attention: undefined });
  }

  /** Timed from when it began, so a later occurrence can tell a wait that went unanswered. */
  private wait(run: RoutineRun, attention: string | undefined) {
    if (run.status !== "waiting" || run.waitingSince === undefined) run.waitingSince = this.now();
    Object.assign(run, { status: "waiting", attention } satisfies Partial<RoutineRun>);
  }

  private async stopRun(run: RoutineRun, detail: string, status: "stopped" | "limit-reached") {
    if (run.target === "room-goal") run.goalStatus = status;
    this.failRun(run, detail, "failed", undefined, status === "limit-reached" ? "run_limit" : "unanswered");
    if (!run.threadId) return;
    if (run.target === "room-goal") await this.options.interruptGoal?.(run.groupId, run.threadId, { status, detail }).catch(() => {});
    else await this.options.interruptTurn?.(run.botId, run.threadId).catch(() => {});
  }

  private failRun(run: RoutineRun, message: string, status: "failed" | "missed" = "failed", alert?: RoutineAlert | null, failedFor?: RoutineFailedFor) {
    Object.assign(run, { status, attention: undefined, error: redactSecretsInText(message).slice(0, 500), finishedAt: this.now(), failedFor } satisfies Partial<RoutineRun>); this.worked.delete(run.id);
    this.saveLater();
    this.emitRun(run);
    const repeat = failsLikeLastOutcome(this.runs, run) || (run.checkKey !== undefined && outcomesNewestFirst(this.runs, run.routineId, run.id)[0]?.status === "failed");
    this.options.onRunFailed?.(cloneRun(run), alert === undefined && repeat ? null : alert);
  }

  private advancePastOccurrence(routine: Routine, now: number, occurrence: number) {
    if (routine.schedule.type === "limit_reset" && routine.schedule.repeat === "every_reset") routine.schedule = this.timedSchedule(routine.schedule, routine.id, occurrence);
    routine.nextRunAt = runsOnce(routine.schedule) ? null : nextOccurrence(routine.schedule, Math.max(now, occurrence));
    // Not a definition edit: bumping updatedAt here would stale a pending confirmation card.
    if (runsOnce(routine.schedule) || (routine.schedule.type === "interval" && routine.nextRunAt === null)) {
      routine.enabled = false;
      routine.updatedAt = Math.max(now, routine.updatedAt + 1);
    }
  }

  private targetState(target: Pick<RoutineRun, "target" | "groupId" | "botId">): "ready" | "busy" | "missing" {
    if (target.target === "room-goal") {
      if (!this.options.goalState) return "missing";
      return this.options.goalState(target.groupId, target.botId);
    }
    return this.options.botState(target.botId);
  }


  private newRun(
    routine: Routine,
    scheduledFor: number,
    manual: boolean,
    allocations: ResultsThreadAllocation[],
    sourceThreadId = routine.sourceThreadId,
  ): RoutineRun {
    const resultsThreadId = resolveRoutineResultsThread(routine, this.options.resolveResultsThread, allocations, this.now());
    const run: RoutineRun = {
      id: randomUUID(),
      routineId: routine.id,
      ...routineRunDefinition(routine),
      scheduledFor,
      status: "queued",
      manual,
      triggerSource: manual ? "manual" : "schedule",
      sourceThreadId,
      resultsThreadId,
      createdAt: this.now(),
    };
    this.runs.push(run);
    return run;
  }

  private discardResultsThreads(allocations: ResultsThreadAllocation[]) {
    for (const { botId, threadId } of allocations) {
      try {
        this.options.discardResultsThread?.(botId, threadId);
      } catch (error) {
        console.error("routine: could not discard uncommitted results thread", error);
      }
    }
  }

  private applyResultsInput(routine: Routine, value: RoutineInput["resultsThreadId"]) {
    if (routine.target !== "bot") {
      if (value != null) throw Object.assign(new Error("Results threads are only available for bot routines"), { status: 400 });
      delete routine.resultsThreadId;
      return;
    }
    if (value === undefined) return;
    if (value === null) {
      const destination = this.options.resolveResultsThread?.(routine, true);
      if (!destination || destination.main) {
        delete routine.resultsThreadId;
        return;
      }
      routine.resultsThreadId = destination.threadId;
      return () => this.options.discardResultsThread?.(routine.botId, destination.threadId);
    }
    if (typeof value !== "string" || !value.trim() || !this.options.isResultsThread?.(routine.botId, value.trim())) {
      throw Object.assign(new Error("Choose a visible results thread belonging to this bot"), { status: 400 });
    }
    routine.resultsThreadId = value.trim();
  }

  private emitRoutine(routine: Routine) {
    this.timer?.poke(); this.options.emit?.({ kind: "routine", routine: this.routineWithHealth(routine) });
  }

  private emitRun(run: RoutineRun) {
    this.timer?.poke(); this.options.emit?.({ kind: "routine.run", run: cloneRun(run) });
    this.notifyRunChanged(run);
    if (run.checkKey && !["queued", "running", "waiting"].includes(run.status)) this.options.checks?.settled(cloneRun(run));
    if (run.status === "completed" || run.status === "failed") {
      const routine = this.routines.find(candidate => candidate.id === run.routineId);
      if (routine) this.emitRoutine(routine);
    }
  }

  private notifyRunChanged(run: RoutineRun) {
    try {
      this.options.onRunChanged?.(cloneRun(run));
    } catch (error) {
      console.error("routine: source-thread lifecycle update failed", error);
    }
  }

  private matchingRoutineRequestReceipt(request: RoutineRequestCommit): RoutineRequestReceipt | null {
    const receipt = this.routineRequestReceipts.find((candidate) => candidate.requestId === request.requestId);
    if (!receipt) return null;
    if (
      receipt.action !== request.action ||
      receipt.messageId !== request.messageId ||
      receipt.botId !== request.botId ||
      receipt.threadId !== request.threadId ||
      receipt.fingerprintVersion !== request.fingerprintVersion ||
      receipt.fingerprint !== request.fingerprint
    ) {
      throw new Error("Routine request receipt does not match this confirmation card");
    }
    return receipt;
  }

  private rememberRoutineRequest(
    request: RoutineRequestCommit,
    resultId: string,
    appliedAt: number,
  ) {
    const existing = this.matchingRoutineRequestReceipt(request);
    if (existing) {
      if (existing.resultId !== resultId) throw new Error("Routine request receipt has another result");
      return;
    }
    this.routineRequestReceipts.unshift({ ...request, resultId, appliedAt });
  }

  private assertWritable(): void {
    if (this.unreadable) throw Object.assign(new Error("Saved routines could not be read. Repair routines.json before changing them."), { status: 503 });
  }

  /** Rolls memory back when the write fails, so a retry never mistakes an uncommitted action for a durable one. */
  private commitMutation(mutate: () => void, rollback?: () => void): void {
    const before = {
      routines: this.routines.map(cloneRoutine),
      runs: this.runs.map(cloneRun),
      receipts: this.routineRequestReceipts.map((receipt) => ({ ...receipt })),
    };
    try {
      mutate();
      this.save();
    } catch (error) {
      this.routines = before.routines;
      this.runs = before.runs;
      this.routineRequestReceipts = before.receipts;
      try { rollback?.(); }
      catch (cleanupError) { console.error("routine: could not discard uncommitted results thread", cleanupError); }
      throw error;
    }
  }

  /** Lands at the end of the running save batch (server/save-batch.ts); what a caller rolls back on failure uses save. */
  private saveLater() { saveSoon(this, () => this.save()); }
  private save() {
    if (this.unreadable) return;
    // Evict only terminal receipts: an active one owns cancellation, timeout and event routing.
    let excess = this.runs.length - MAX_RUNS;
    for (let index = 0; index < this.runs.length && excess > 0;) {
      if (["queued", "running", "waiting"].includes(this.runs[index]!.status)) {
        index += 1;
        continue;
      }
      this.runs.splice(index, 1);
      excess -= 1;
    }
    mkdirSync(dirname(this.file), { recursive: true });
    this.disk.write(JSON.stringify({
      version: 1,
      ...(this.frozenPending ? {} : { frozenResultsCleared: true }),
      routines: [...this.routines, ...this.unloadedRoutines],
      runs: this.runs,
      routineRequestReceipts: this.routineRequestReceipts,
      webhookRunReceipts: this.webhookRunReceipts,
      ...(this.startupLaunchId === undefined ? {} : { startupLaunchId: this.startupLaunchId }),
      ...(this.ownerNotices.length ? { ownerNotices: this.ownerNotices } : {}),
      ...(this.holds.length ? { holds: this.holds } : {}),
    } satisfies RoutineFile));
  }
}
