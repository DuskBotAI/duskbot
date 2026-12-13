import { AsyncLocalStorage } from "node:async_hooks";
import type { IncomingMessage, ServerResponse } from "node:http";

// Where the account service's state lives. Every module keeps its state in memory and says when it changed; a backend
// makes that durable. Without one (tests, local fixtures) each store is a JSON file in the data folder; production sets
// the MongoDB backend once at start (main.ts), before any store opens.
export interface StateHandle<T extends object> {
  state: T;
  /** write at once: money, webhooks, provisioning steps */
  commit(): void;
  /** write soon; several changes share one write */
  changed(): void;
  /** write soon, and only this row of the store's `field` collection changed (nothing else since): a backend may then
   *  diff that row instead of every row. anything else changed too, call changed() */
  changedRow(field: string, row: object): void;
  /** write what is pending now */
  close(): void;
}

export interface StateBackend {
  open<T extends object>(name: string, initial: () => T, valid: (value: unknown) => value is T): StateHandle<T>;
  /** one append-only log line (the managed cloud's audit), written with the next flush */
  append(log: string, entry: object): void;
  /** resolves once everything changed so far is durable (changes made later are not waited for); rejects with a
   *  NotWrittenError when that does not happen within `timeoutMs`. a store whose write fails for good holds back only
   *  the requests that changed it. with `own`, only what the current request changed is waited for */
  settled(timeoutMs?: number, scope?: { own?: boolean }): Promise<void>;
  health(): { ok: boolean; detail: string };
  /** a row as last written to the database (not as held in memory), or null: what a check before an irreversible step
   *  re-reads */
  written(store: string, field: string, key: string): unknown;
}

export class NotWrittenError extends Error {
  readonly reason: string;
  readonly stores: string[];
  constructor(reason: string, stores: string[]) { super(`State not written in time (${reason}).`); this.name = "NotWrittenError"; this.reason = reason; this.stores = stores; }
}

let current: StateBackend | null = null;
const request = new AsyncLocalStorage<Set<string>>();

export function useStateBackend(backend: StateBackend | null) { current = backend; }
export function stateBackend(): StateBackend | null { return current; }
/** runs one request's work: the stores it changes are remembered, so its answer waits on them even while another
 *  store cannot be written */
export function inRequest<R>(work: () => R): R { return request.run(new Set(), work); }
export function storesChangedByRequest(): Set<string> | undefined { return request.getStore(); }
/** a change whose loss in a crash is harmless (when a session was last seen): it is written as usual, but the current
 *  request's answer does not wait for it */
export function bestEffort<R>(work: () => R): R { return request.exit(work); }
/** what a response waits for before the client hears it: nothing without a backend. a read waits only for what it
 *  changed itself; a mutation waits for everything changed before it answers */
export function persisted(timeoutMs?: number, { read = false }: { read?: boolean } = {}): Promise<void> {
  return current ? current.settled(timeoutMs, { own: read }) : Promise.resolve();
}

/** a client hears an answer only once what the request changed is written; when that fails it gets a dropped
 *  connection, never a success that was not kept */
export function answerWhenWritten(handle: (req: IncomingMessage, res: ServerResponse) => unknown, dropped: (error: unknown) => void, timeoutMs?: number) {
  return (req: IncomingMessage, res: ServerResponse) => {
    const end = res.end.bind(res) as (...args: unknown[]) => ServerResponse;
    const read = req.method === "GET" || req.method === "HEAD" || req.method === "OPTIONS";
    res.end = ((...args: unknown[]) => {
      persisted(timeoutMs, { read }).then(() => end(...args), error => { dropped(error); res.destroy(); });
      return res;
    }) as ServerResponse["end"];
    return inRequest(() => handle(req, res));
  };
}

/** one log line per burst of responses dropped for `cause`, then how many more followed within `windowMs` */
export function createDropLog(log: (line: string) => void, windowMs = 30_000) {
  let burst: { more: number; reasons: Set<string> } | null = null;
  return (error: unknown) => {
    const reason = error instanceof NotWrittenError ? error.reason : error instanceof Error ? error.name : "error";
    if (burst) { burst.more++; burst.reasons.add(reason); return; }
    log(`a response was dropped because its changes were not written (${reason})`);
    const current = burst = { more: 0, reasons: new Set<string>() };
    setTimeout(() => {
      burst = null;
      if (current.more) log(`${current.more} more response${current.more === 1 ? " was" : "s were"} dropped in the ${Math.round(windowMs / 1000)} s after (${[...current.reasons].join("; ").slice(0, 400)})`);
    }, windowMs).unref?.();
  };
}
