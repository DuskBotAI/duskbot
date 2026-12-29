// The seam between the account service and a managed cloud backend (apps/cloud-service): one machine per cloud, run,
// slept, woken, backed up and retired by the backend. The service stores the backend's per-cloud record opaquely in
// `StoredCloud.managed` and knows nothing of the provider behind it.
import type { IncomingMessage, ServerResponse } from "node:http";
import type { CloudDesktopView } from "../../../../shared/billing-api.ts";
import type { DesktopPlan, HomeClient, ManagedCloudState, StoredCloud } from "./types.ts";
import type { WorkspaceCost } from "../../../cloud-service/src/provider.ts";

/** What the clouds service lends its managed backend. */
export interface ManagedCloudContext {
  dataDir: string;
  home: HomeClient;
  now(): number;
  save(cloud: StoredCloud): void;
  /** every cloud in the store, for decisions that compare clouds (the edge's route lookup, the claim) */
  clouds(): StoredCloud[];
  /** writes the store as it is now */
  commit(): void;
  /** the cloud's record as stored on disk now, re-read right before anything irreversible */
  stored(cloudId: string): StoredCloud | null;
  unseal(value: string): string;
  seal(value: string): string;
  dashboardUrl: string;
  adminOrigin: string;
  removeWorkspace(workspaceId: string): void;
  /** a fresh signed entitlement for this cloud's home, or null when this service signs none */
  entitlement(cloud: StoredCloud): string | null;
  /** a link grant for the cloud's account, for its home's phone relay, or null when this service signs none */
  linkGrant?(cloud: StoredCloud): string | null;
  /** runs a reconcile pass now; with a cloud id, keeps running them every second until that cloud's wake is through */
  kick?(cloudId?: string): void;
}

export interface ManagedCloudRoutesContext {
  publicUrl: string;
  readJson(req: IncomingMessage): Promise<Record<string, unknown>>;
  json(res: ServerResponse, status: number, data: unknown): void;
  /** the client's address as the edge reports it, for rate limits */
  clientIp(req: IncomingMessage): string;
}

/** A managed backend, bound to one clouds service. */
export interface ManagedCloud {
  /** a cloud of these kinds runs on the backend from activation on */
  readonly kinds: ReadonlyArray<DesktopPlan["kind"]>;
  /** the backend's record for a newly activated cloud */
  fresh(): ManagedCloudState;
  /** one lifecycle step; throws to be retried later (`retryAt` decides when) */
  reconcile(cloud: StoredCloud): Promise<void>;
  /** when a failed step runs again; null leaves it to the service's own backoff */
  retryAt(cloud: StoredCloud, error: unknown): number | null;
  /** fields the backend adds to the cloud's view (retention, backups, deletion) */
  view(cloud: StoredCloud): Partial<CloudDesktopView>;
  /** after each pass over every cloud (a stray machine sweep, say) */
  afterPass(clouds: StoredCloud[]): Promise<void>;
  /** an ended cloud still within retention, with no deletion under way: a new plan brings it back with its data */
  revivable(cloud: StoredCloud): boolean;
  /** the owner's own deletion of a managed cloud's data: never at once, after an emailed confirmation and an undo window */
  requestDelete(cloud: StoredCloud, link: (token: string) => string): void;
  confirmDelete(cloud: StoredCloud, token: string): number;
  cancelDelete(cloud: StoredCloud): void;
  /** the operator's deletion of a cloud whose plan ended (test accounts, abuse): skips the retention wait and the owner's
   *  undo window, nothing else. The home is saved as a provider snapshot, read back ready, before its machine is deleted;
   *  that snapshot and its backups are kept for the retention window (7 days for an unpaid trial, else the retention days) */
  operatorDelete(cloud: StoredCloud, reason: string): void;
  /** its account was deleted: deleted at once (no 7-day undo, nobody is left to undo it), past any paid period, unless held */
  accountDeleted?(cloud: StoredCloud): void;
  /** a backup of a running cloud now (its owner's move into it was checked); false when it did not run or was asked too soon */
  backupNow?(cloud: StoredCloud): Promise<boolean>;
  /** a client met the provider's own pause page at a running home's address: it reads as waking, not awake, and the next pass resumes it; false when the cloud is not running */
  providerPageSeen?(cloud: StoredCloud): boolean;
  /** the public address its home answers at whenever it has a machine, kept while it has none (an ended plan's archive);
   *  null when it was never given one */
  publicOrigin?(cloud: StoredCloud): string | null;
  /** apply a pending plan change now instead of at the next idle sleep */
  resizeNow(cloud: StoredCloud): void;
  resizing(cloud: StoredCloud): boolean;
  /** its owner has the dashboard open on it: a hint that keeps an awake home up a while, never a wake */
  noteView?(cloud: StoredCloud): void;
  /** the operator just blocked it (`suspended` is stored): its machine is asked to stop at once, and every step keeps it stopped */
  blocked?(cloud: StoredCloud, reason: string): void;
  /** the operator lifted the block: asleep until somebody wakes it, a setup the block cut off included */
  unblocked?(cloud: StoredCloud): void;
  /** the provider paused its machine for abuse and refuses to start it: no wake is taken until the operator allows a try */
  providerLocked?(cloud: StoredCloud): boolean;
  allowLockedTry?(cloud: StoredCloud): void;
  /** an operator hold: nothing is deleted while it is set */
  setHold(cloud: StoredCloud, hold: boolean): void;
  /** the operator ends a home package's trial early, once its self-test passed (preview's test clouds) */
  endTrial?(cloud: StoredCloud, reason: string): { ended: string } | { refused: "no_trial" | "self_test_pending" };
  /** the home release "update now" would install, else null (none newer that verifies and the signed policy allows, or a
   *  trial runs); a version that failed on this cloud counts, as update now may retry it once */
  pendingUpdate?(cloud: StoredCloud): string | null;
  /** the operator's "update now": the next pass installs the pending release, skipping only the holds for the person on
   *  the home and its running work; signature, policy, trial and rollback are unchanged */
  updateNow?(cloud: StoredCloud, reason: string): { queued: string } | { refused: "no_update" };
  /** the operator's "retry setup now" for a first setup in its error state: its next attempt on the next pass, with the
   *  scheduled retry's guards (a paying plan, not suspended, no deletion, its setup script not failed every time) */
  retrySetup?(cloud: StoredCloud, reason: string): RetrySetupAnswer;
  /** the operator's egress allowance: the month's pause `gb` later; `lifted`: a home paused for reaching it may wake again */
  /** one look at the machine's use, scored while it is on a free trial (billing/trial-use.ts); true when that paused it */
  trialUse?(cloud: StoredCloud, use: import("../billing/trial-use.ts").MachineUse): boolean;
  egressAllow?(cloud: StoredCloud, gb: number, who: string): { extraGb: number; lifted: boolean };
  /** its owner's export from a home paused for its upload: one wake at full speed with a one-off allowance, then paused again */
  exportWake?(cloud: StoredCloud): { state: "waking" | "awake" } | { refused: "not_paused" | "spent" };
  /** what the provider measured for the cloud's current machine, this month or from `from` until now */
  usage?(cloud: StoredCloud, from?: number): Promise<{ runningSeconds: number; vcpuSeconds: number; memGiBSeconds: number; diskGiBSeconds: number; egressBytes: number } | null>;
  /** the provider workspace's bill so far this period, every machine in it included (preview's share one workspace) */
  workspaceCost?(): Promise<WorkspaceCost | null>;
  /** the backend's own routes (machine claims, the edge's route lookup); true when answered */
  handle?(req: IncomingMessage, res: ServerResponse, url: URL, context: ManagedCloudRoutesContext): Promise<boolean>;
  close(): void;
}

/** why a "retry setup now" was refused; "busy" is the clouds service's own: a step of that cloud is running */
export type RetrySetupRefusal = "not_in_setup_error" | "suspended" | "no_plan" | "deleting" | "setup_script_failed" | "busy";
export type RetrySetupAnswer = { queued: true; already: boolean } | { refused: RetrySetupRefusal };

/** How a backend is attached: built once the clouds service can lend it a context. */
export interface ManagedCloudFactory {
  readonly kinds: ReadonlyArray<DesktopPlan["kind"]>;
  create(context: ManagedCloudContext): ManagedCloud;
}

export class ManagedCloudError extends Error {
  readonly status: number;
  readonly code: string;
  constructor(status: number, code: string) { super(code); this.name = "ManagedCloudError"; this.status = status; this.code = code; }
}
