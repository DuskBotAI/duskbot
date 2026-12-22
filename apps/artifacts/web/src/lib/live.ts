import { HocuspocusProvider, HocuspocusProviderWebsocket, WebSocketStatus } from "@hocuspocus/provider";
import { useEffect, useState, useSyncExternalStore } from "react";
import * as Y from "yjs";
import { ARTIFACT_ROUTES, LIVE_PEER_COLORS, cleanGuestName } from "../../../../../shared/artifacts.ts";
import { liveDocName } from "../../../../../shared/artifacts-doc-schema.ts";

export interface LivePeer {
  id: string;
  name: string;
  color: string;
  avatarUrl?: string;
  /** not signed in: a name they picked, shown as a guest */
  guest?: true;
}

/** A person in the document now, as `usePresence` returns them. */
export interface PresencePeer extends LivePeer {
  clientId: number;
  self: boolean;
}

export type LiveStatus = "connecting" | "saving" | "saved" | "offline" | "denied";

/** Why the live service turned this person away: no access, a refusal worth trying again (a full room), or too many
 * changes sent through an editable link in a short time. */
export type LiveDenial = "access" | "busy" | "slow";

/** The live service's refusal reasons; a reason not listed here is treated as "busy", so the page offers Try again. */
export const LIVE_REFUSALS: Record<string, LiveDenial> = {
  "permission-denied": "access",
  forbidden: "access",
  "unknown document": "access",
  "room-full": "busy",
  room_full: "busy",
  full: "busy",
  "rate-limited": "slow",
};

export function liveDenial(reason: string): LiveDenial {
  return Object.hasOwn(LIVE_REFUSALS, reason) ? LIVE_REFUSALS[reason]! : "busy";
}

/** Only these answers to a token request mean no; a 429, a 5xx or a dropped connection is retried. */
const TOKEN_REFUSED = new Set([401, 403, 404, 410]);

export function tokenRefused(error: unknown): boolean {
  const status = (error as { status?: unknown } | null)?.status;
  return typeof status === "number" && TOKEN_REFUSED.has(status);
}

export function tokenBackoff(attempt: number, random = Math.random): number {
  const base = Math.min(15_000, 500 * 2 ** attempt);
  return Math.round(base * (0.75 + random() * 0.5));
}

export class TokenSuperseded extends Error {}

/** Fetches a token, retrying with backoff until it arrives, the server refuses, or a newer attempt replaces this one. */
export async function fetchToken(get: () => Promise<string>, current: () => boolean, sleep = (ms: number) => new Promise<void>((done) => setTimeout(done, ms))): Promise<string> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await get();
    } catch (error) {
      if (tokenRefused(error)) throw error;
    }
    await sleep(tokenBackoff(attempt));
    if (!current()) throw new TokenSuperseded("live token superseded");
  }
}

export interface LiveSnapshot {
  status: LiveStatus;
  denial: LiveDenial | null;
  synced: boolean;
  writable: boolean;
  /** whether anyone with the link may edit, as the server last said; null until it has */
  linkEdit: boolean | null;
  /** this guest sent changes faster than a shared link takes; writing pauses, then the page connects again and sends
   * what was not saved */
  slow: boolean;
  full: boolean;
  me: LivePeer | null;
  lastVersion: { n: number; via: string } | null;
}

type LiveNote =
  | { t: "me"; user: LivePeer; writable: boolean; linkEdit?: boolean }
  | { t: "full"; full: boolean }
  | { t: "version"; n: number; via: string }
  | { t: "slow"; ms: number }
  | { t: "refused" };

interface LiveConfig {
  /** Fetches a fresh live token for an artifact; called on every connect and reconnect. */
  getToken(artifactId: string): Promise<string>;
  url(): string;
}

/** The name and caret colour someone not signed in goes by, kept in this browser. */
export interface GuestIdentity { name: string; color: string }

const GUEST_KEY = "dusk-art-guest";
const ADJECTIVES = ["Amber", "Brisk", "Calm", "Clever", "Golden", "Hazel", "Jolly", "Kind", "Lucky", "Merry", "Nimble", "Quiet", "Rosy", "Sunny", "Swift", "Tidy", "Witty", "Zesty"];
const ANIMALS = ["Badger", "Crane", "Dolphin", "Falcon", "Fox", "Gecko", "Heron", "Koala", "Lynx", "Marten", "Otter", "Owl", "Panda", "Puffin", "Robin", "Seal", "Tapir", "Wren"];
const pick = <T,>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)]!;

export function guestIdentity(): GuestIdentity {
  try {
    const saved = JSON.parse(localStorage.getItem(GUEST_KEY) ?? "null") as Partial<GuestIdentity> | null;
    const name = cleanGuestName(saved?.name);
    if (name && typeof saved?.color === "string" && (LIVE_PEER_COLORS as readonly string[]).includes(saved.color)) return { name, color: saved.color };
  } catch { /* storage blocked or unreadable: a fresh name */ }
  const fresh = { name: `${pick(ADJECTIVES)} ${pick(ANIMALS)}`, color: pick(LIVE_PEER_COLORS) };
  saveGuest(fresh);
  return fresh;
}

function saveGuest(identity: GuestIdentity): void {
  try { localStorage.setItem(GUEST_KEY, JSON.stringify(identity)); } catch { /* private mode: the name lasts this visit */ }
}


const unsavedKey = (artifactId: string) => `dusk-art-unsaved:${artifactId}`;

/** Whether this page was reloaded because the server refused its last changes; answers once. */
export function takeUnsavedNotice(artifactId: string): boolean {
  try {
    const was = sessionStorage.getItem(unsavedKey(artifactId)) === "1";
    sessionStorage.removeItem(unsavedKey(artifactId));
    return was;
  } catch {
    return false;
  }
}

function csrfToken(): string {
  return document.querySelector<HTMLMetaElement>('meta[name="dusk-art-csrf"]')?.content ?? "";
}

let config: LiveConfig = {
  async getToken(artifactId) {
    const res = await fetch(ARTIFACT_ROUTES.liveToken.replace(":id", encodeURIComponent(artifactId)), {
      method: "POST",
      credentials: "same-origin",
      headers: { "content-type": "application/json", "x-dusk-art-csrf": csrfToken() },
      body: JSON.stringify(guestIdentity()),
    });
    if (!res.ok) throw Object.assign(new Error(`live token ${res.status}`), { status: res.status });
    const body = (await res.json()) as { token?: unknown };
    if (typeof body.token !== "string") throw new Error("live token missing");
    return body.token;
  },
  url: () => `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}${ARTIFACT_ROUTES.live}`,
};

/** Lets the app shell supply its own token fetch (with its CSRF handling) and socket URL. */
export function configureLive(next: Partial<LiveConfig>): void {
  config = { ...config, ...next };
}

/** One live connection to one artifact's document, shared by every component that shows it. */
export class LiveSession {
  readonly artifactId: string;
  readonly doc = new Y.Doc();
  readonly provider: HocuspocusProvider;
  private readonly socket: HocuspocusProviderWebsocket;
  private snapshot: LiveSnapshot = { status: "connecting", denial: null, synced: false, writable: false, linkEdit: null, slow: false, full: false, me: null, lastVersion: null };
  private slowTimer: ReturnType<typeof setTimeout> | undefined;
  private tokenRun = 0;
  private tokenFailure: "refused" | "superseded" | null = null;
  private readonly listeners = new Set<() => void>();
  private online = typeof navigator === "undefined" ? true : navigator.onLine;
  refs = 0;

  constructor(artifactId: string) {
    this.artifactId = artifactId;
    this.socket = new HocuspocusProviderWebsocket({ url: config.url(), maxDelay: 8000 });
    this.provider = new HocuspocusProvider({
      websocketProvider: this.socket,
      name: liveDocName("doc", artifactId),
      document: this.doc,
      token: () => this.token(),
      onSynced: () => this.patch({ synced: true }),
      onStatus: () => this.refresh(),
      onUnsyncedChanges: () => this.refresh(),
      onAuthenticationFailed: ({ reason }) => this.denied(reason),
      onStateless: ({ payload }) => this.note(payload),
    });
    this.provider.attach();
    if (typeof window !== "undefined") {
      window.addEventListener("online", this.onNetwork);
      window.addEventListener("offline", this.onNetwork);
    }
  }

  /** Hocuspocus reports a token fetch that throws as an authentication failure, so only a real refusal may throw. */
  private async token(): Promise<string> {
    const run = ++this.tokenRun;
    try {
      return await fetchToken(() => config.getToken(this.artifactId), () => run === this.tokenRun);
    } catch (error) {
      this.tokenFailure = error instanceof TokenSuperseded ? "superseded" : "refused";
      throw error;
    }
  }

  private denied(reason: string): void {
    const failure = this.tokenFailure;
    this.tokenFailure = null;
    if (failure === "superseded") return;
    this.patch({ status: "denied", denial: failure === "refused" ? "access" : liveDenial(reason) });
  }

  /** Connects again in place, keeping any typing not yet sent. */
  retry(): void {
    this.snapshot = { ...this.snapshot, status: "connecting", denial: null };
    for (const fn of this.listeners) fn();
    if (this.socket.status !== WebSocketStatus.Connected) {
      void this.socket.connect();
      return;
    }
    // @hocuspocus/provider 4.8: connect() is a no-op until the old socket has finished closing
    const again = () => {
      this.socket.off("disconnect", again);
      void this.socket.connect();
    };
    this.socket.on("disconnect", again);
    this.socket.disconnect();
  }

  private onNetwork = () => {
    this.online = navigator.onLine;
    this.refresh();
  };

  private note(payload: string): void {
    let note: LiveNote;
    try {
      note = JSON.parse(payload) as LiveNote;
    } catch {
      return;
    }
    if (note.t === "refused") return this.discardUnsaved();
    if (note.t === "me") {
      // writing stopped (the link no longer edits) while changes were still on their way: they will not be saved
      if (this.snapshot.writable && !note.writable && this.provider.hasUnsyncedChanges) return this.discardUnsaved();
      this.patch({ me: note.user, writable: note.writable, ...(typeof note.linkEdit === "boolean" ? { linkEdit: note.linkEdit } : {}) });
      this.provider.awareness?.setLocalStateField("user", note.user);
    } else if (note.t === "full") this.patch({ full: note.full });
    else if (note.t === "slow") {
      this.patch({ slow: true });
      clearTimeout(this.slowTimer);
      this.slowTimer = setTimeout(() => {
        this.patch({ slow: false });
        this.retry();
      }, Math.min(60_000, Math.max(1000, Number(note.ms) || 0) + 500));
    }
    else if (note.t === "version") this.patch({ lastVersion: { n: note.n, via: note.via } });
  }

  private refresh(): void {
    if (this.snapshot.status === "denied") return;
    const connected = this.socket.status === "connected" && this.provider.isAuthenticated;
    const status: LiveStatus = !this.online || (!connected && this.snapshot.synced)
      ? "offline"
      : !connected || !this.snapshot.synced
        ? "connecting"
        : this.provider.hasUnsyncedChanges
          ? "saving"
          : "saved";
    this.patch({ status });
  }

  private patch(next: Partial<LiveSnapshot>): void {
    const merged = { ...this.snapshot, ...next };
    if ((Object.keys(next) as (keyof LiveSnapshot)[]).every((k) => merged[k] === this.snapshot[k])) return;
    this.snapshot = merged;
    for (const fn of this.listeners) fn();
    if ("synced" in next) this.refresh();
  }

  /** The server refused this page's changes: never keep showing text it does not have. The page loads the saved
   * document again (a fresh Yjs client), and says once that the last changes were not saved. */
  private discardUnsaved(): void {
    try { sessionStorage.setItem(unsavedKey(this.artifactId), "1"); } catch { /* storage blocked: the reload still shows the saved document */ }
    location.reload();
  }

  /** A guest's new name and colour: kept in this browser and shown to everyone in the document at once. */
  renameGuest(next: GuestIdentity): GuestIdentity | null {
    const name = cleanGuestName(next.name);
    if (!name) return null;
    const identity = { name, color: (LIVE_PEER_COLORS as readonly string[]).includes(next.color) ? next.color : guestIdentity().color };
    saveGuest(identity);
    this.provider.sendStateless(JSON.stringify({ t: "name", ...identity }));
    return identity;
  }

  get state(): LiveSnapshot {
    return this.snapshot;
  }

  subscribe = (fn: () => void): (() => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };

  destroy(): void {
    this.tokenRun++;
    clearTimeout(this.slowTimer);
    if (typeof window !== "undefined") {
      window.removeEventListener("online", this.onNetwork);
      window.removeEventListener("offline", this.onNetwork);
    }
    this.provider.destroy();
    this.socket.destroy();
    this.doc.destroy();
  }
}

const sessions = new Map<string, LiveSession>();
const registry = new Set<() => void>();

export function acquireSession(artifactId: string): LiveSession {
  let s = sessions.get(artifactId);
  if (!s) {
    s = new LiveSession(artifactId);
    sessions.set(artifactId, s);
    for (const fn of registry) fn();
  }
  s.refs++;
  return s;
}

export function releaseSession(session: LiveSession): void {
  session.refs--;
  if (session.refs > 0) return;
  // a remount in the same tick (React strict mode, a route swap) keeps the socket
  setTimeout(() => {
    if (session.refs > 0 || sessions.get(session.artifactId) !== session) return;
    sessions.delete(session.artifactId);
    session.destroy();
    for (const fn of registry) fn();
  }, 0);
}

function useSessionFor(artifactId: string): LiveSession | null {
  return useSyncExternalStore(
    (fn) => {
      registry.add(fn);
      return () => registry.delete(fn);
    },
    () => sessions.get(artifactId) ?? null,
  );
}

/** Holds the live session for as long as the calling component is mounted. */
export function useLiveSession(artifactId: string): LiveSession {
  const [session] = useState(() => acquireSession(artifactId));
  useEffect(() => () => releaseSession(session), [session]);
  return session;
}

const NOT_LIVE: LiveSnapshot = { status: "connecting", denial: null, synced: false, writable: false, linkEdit: null, slow: false, full: false, me: null, lastVersion: null };

export function useLiveState(artifactId: string): LiveSnapshot {
  const session = useSessionFor(artifactId);
  return useSyncExternalStore(session?.subscribe ?? (() => () => {}), () => session?.state ?? NOT_LIVE);
}

function peersOf(session: LiveSession): PresencePeer[] {
  const awareness = session.provider.awareness;
  if (!awareness) return [];
  const seen = new Set<string>();
  const peers: PresencePeer[] = [];
  for (const [clientId, state] of awareness.getStates()) {
    const user = state.user as LivePeer | undefined;
    if (!user?.id || seen.has(user.id)) continue;
    seen.add(user.id);
    peers.push({ ...user, clientId, self: clientId === awareness.clientID });
  }
  return peers.sort((a, b) => Number(b.self) - Number(a.self));
}

/** The people in an artifact's document now, yourself first, one entry per person across their tabs. */
export function usePresence(artifactId: string): PresencePeer[] {
  const session = useSessionFor(artifactId);
  const [peers, setPeers] = useState<PresencePeer[]>(() => (session ? peersOf(session) : []));
  useEffect(() => {
    if (!session?.provider.awareness) {
      setPeers([]);
      return;
    }
    const awareness = session.provider.awareness;
    const update = () => setPeers(peersOf(session));
    update();
    awareness.on("change", update);
    return () => awareness.off("change", update);
  }, [session]);
  return peers;
}
