import type { DashboardLink } from "../../dashboard/server/clouds/bootstrap.ts";
import { RetryableCloudError } from "../../dashboard/server/clouds/http.ts";
import type { CloudProvider, CreateServerInput, ProviderServer } from "../../dashboard/server/clouds/types.ts";
import type { ReleaseKey } from "./release-signing.ts";

export type MachineState = "creating" | "starting" | "running" | "stopping" | "stopped" | "error";
/** the provider paused one machine itself and refuses its starts: `reason` is its word for why, when it says */
export interface MachineLock { reason: string | null; until: number | null }
export interface MachineRecord {
  id: string;
  state: MachineState;
  cloudId: string | null;
  scope: string | null;
  type: string | null;
  stoppedAt: number | null;
  setup: "pending" | "running" | "done" | "failed" | null;
  /** set while the provider's abuse check keeps this machine paused */
  lock?: MachineLock | null;
  createdAt: number | null;
  /** the provider's own word for its state and the operation under way, for logs only */
  detail?: string;
  /** the provider operation still under way on the machine: until it ends, the provider refuses any other change */
  operationId?: string | null;
}
export interface MachineCommandResult { ok: boolean; exitCode: number | null; stdout: string }
export interface MachineDeletion { id: string; status: "pending" | "processing" | "blocked" | "completed" }
export interface MachineCreateInput extends CreateServerInput {
  files?: Array<{ path: string; content: string }>;
  ttlSeconds: number | null;
  attempt?: number;
  /** boot from this provider snapshot (a home archived when its plan ended) instead of a fresh template: already set up */
  snapshotId?: string | null;
}
/** what the provider measured for one machine over a window */
export interface MachineUsage { from: number; to: number; runningSeconds: number; vcpuSeconds: number; memGiBSeconds: number; diskGiBSeconds: number; egressBytes: number }
/** the provider workspace's bill so far this period: every machine in it (another deployment's too), with disk and egress
 *  charged only beyond what the plan includes, rated up to `ratedUntil`; `allowanceCents` is the plan fee, which usage draws down */
export interface WorkspaceCost {
  periodStart: number; periodEnd: number; ratedUntil: number;
  costCents: number; computeCents: number; storageCents: number; egressCents: number; egressGiB: number; allowanceCents: number;
}

export interface MachineProvider extends CloudProvider {
  readonly name: "managed";
  readonly scope: string;
  create(input: MachineCreateInput): Promise<ProviderServer>;
  machine(serverId: string): Promise<MachineRecord | null>;
  inventory(): Promise<MachineRecord[]>;
  listed(serverId: string): Promise<boolean>;
  origin(serverId: string): Promise<string>;
  run(serverId: string, command: string, timeoutSeconds?: number): Promise<MachineCommandResult>;
  lease(serverId: string, ttlSeconds: number | null): Promise<void>;
  /** `bytes`: the size of the tar the read will stream, when the provider knows it */
  latestSnapshot(serverId: string): Promise<{ id: string; at: number; bytes?: number | null } | null>;
  snapshotTar(snapshotId: string, path: string): Promise<ReadableStream<Uint8Array>>;
  /** a file onto the machine: bytes in memory, or a stream of a known length (a restore's tar, a piece at a time) */
  upload(serverId: string, path: string, body: Uint8Array | UploadStream): Promise<void>;
  deletion(operationId: string): Promise<MachineDeletion | null>;
  requestDelete(serverId: string): Promise<{ operationId: string | null; gone: boolean }>;
  limits(): Promise<{ nextStartCents: number | null } | null>;
  usage(serverId: string, from?: number): Promise<MachineUsage | null>;
  /** null when the provider does not say */
  workspaceCost?(): Promise<WorkspaceCost | null>;
  /** the machine stopped and saved whole (system disk and /data) as a provider snapshot named `name`; the same name again
   *  finds the one already made. null: the machine is gone. `cold`: a paused machine is stopped as it lies, without resuming
   *  it: its memory is dropped, so nothing it was running starts again */
  archive(serverId: string, name: string, options?: { cold?: boolean }): Promise<{ id: string } | null>;
  /** a snapshot deleted; one already gone is no error */
  deleteSnapshot(snapshotId: string): Promise<void>;
  /** the snapshot of that name deleted, if there is one */
  deleteSnapshotNamed(name: string): Promise<void>;
}

export class ProviderError extends Error {
  readonly status: number;
  readonly code: string;
  constructor(status: number, code: string) { super(`The provider refused the request: ${code}.`); this.name = "ProviderError"; this.status = status; this.code = code; }
}
/** the provider refuses to start the machine for its own account's sake (an unpaid workspace, a suspended key), not the home's */
export class ProviderPausedError extends ProviderError {
  constructor(status: number, code: string) { super(status, code); this.name = "ProviderPausedError"; }
}
export class ProviderBusyError extends RetryableCloudError {
  constructor(code: string) { super(`The provider is busy: ${code}.`); this.name = "ProviderBusyError"; }
}
/** the provider accepted the request and is still carrying it out: a wait, not a failure, looked at again after `retryAfterMs`.
 *  `started`: this call resumed or started a machine on the way, so it is billed as a start */
export class ProviderPendingError extends RetryableCloudError {
  readonly retryAfterMs: number;
  readonly started: boolean;
  constructor(message: string, retryAfterMs: number, started = false) {
    super(message); this.name = "ProviderPendingError"; this.retryAfterMs = retryAfterMs; this.started = started;
  }
}
/** `startLimit`: the account's own start limit, which every machine meets; any other limit is this request's alone */
export interface ProviderLimitInfo { nextStartAt: number | null; window: "minute" | "hour" | "day" | null; cause: string | null; startLimit: boolean }
export class ProviderLimitError extends RetryableCloudError {
  readonly retryAfterMs: number | null;
  readonly info: ProviderLimitInfo;
  constructor(retryAfterMs: number | null, info?: ProviderLimitInfo) {
    super("The cloud provider asked us to slow down."); this.name = "ProviderLimitError"; this.retryAfterMs = retryAfterMs;
    this.info = info ?? { nextStartAt: null, window: null, cause: null, startLimit: false };
  }
}

/** one machine's own pause (never the account's limit), which only the operator can sort out with the provider */
export class ProviderLockedError extends ProviderLimitError {
  readonly lock: MachineLock;
  constructor(retryAfterMs: number | null, cause: string, lock: MachineLock) {
    super(retryAfterMs, { nextStartAt: null, window: null, cause, startLimit: false });
    this.name = "ProviderLockedError"; this.message = "The provider keeps this machine paused."; this.lock = lock;
  }
}

export interface HomeBootInput { cloudId: string; adminOrigin: string; secret: string; dashboardUrl: string; link: DashboardLink; team?: { id: string; name: string } }
export interface HomeClaimInput { cloudId: string; claim: string; redeem: string }
export interface HomeSetupOptions { releaseKeys: readonly ReleaseKey[]; requireSigned: boolean }
export type HomeBootContent = { v: 1; env: Record<string, string>; link: DashboardLink; machine: string }
export interface MachineImage {
  homeVolume: string;
  packagePath: string;
  restorePath: string;
  bootFile(input: HomeBootInput): { path: string; content: string };
  claimBootFile(input: HomeClaimInput): { path: string; content: string };
  bootContent(input: HomeBootInput): HomeBootContent;
  setupScript(options: HomeSetupOptions): string;
  installCommand(sha: string, url?: string, sig?: string, floor?: string | null): string;
  startCommand(origin: string, upstream?: string): string;
  restoreCommand: string;
  /** back to the app the last install replaced (prints "rolled back") */
  rollbackCommand: string;
  /** prints the bot computers' image state: ready, building, failed or none */
  desktopStatusCommand: string;
  /** moves the home's saved phone relay tunnel aside (prints "moved aside" or "none") */
  phoneRelayAsideCommand: string;
  /** prints the home's last self-test checks (`version=x name=ok|failed|skipped ...`, or `none`) */
  selfTestChecksCommand?: string;
  /** prints the saved routine runs `ids` as JSON lines (id, status, failedFor, error, errorCode, stopReason), or `none` */
  runFailuresCommand?(ids: readonly string[]): string;
  /** brings docker and the docker gate back (prints ok, none, healed <what>... or down docker|gate); `refreshGate`
   *  also restarts a gate that answers but runs an older package's code, which cuts live bot computer sessions */
  computerCheckCommand(refreshGate: boolean): string;
  /** frees what can be had again when the root disk is under pressure; `snapshot` also has it remove a backup's
   *  leftover snapshot tar whatever the disks hold (prints `disk root <pct> <kb> data <pct> <kb> freed <kb> [steps]` or `disk unknown`) */
  diskUpkeepCommand(snapshot: boolean): string;
  /** sets the machine's clock to `nowMs` when it is more than 30 s off (prints ok, set <offset seconds> or failed) */
  clockCheckCommand(nowMs: number): string;
  /** puts this service's home control script on a home that runs another (prints control current, updated or failed),
   *  with the sha256 it checks against */
  controlRefresh?(options: HomeSetupOptions): { sha256: string; command: string };
}

/** a body read a piece at a time, `bytes` long in all */
export interface UploadStream { stream: AsyncIterable<Uint8Array>; bytes: number }

/** why a read was cut, for the log: fetch's "terminated" says nothing until its cause is read */
export function readFailure(error: unknown): string {
  const e = error as { message?: unknown; cause?: { code?: unknown; message?: unknown } } | null;
  const cause = e?.cause ? String(e.cause.code ?? e.cause.message ?? "") : "";
  return `${String(e?.message ?? error)}${cause ? ` (${cause})` : ""}`;
}
