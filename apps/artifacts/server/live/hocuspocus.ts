import { createHash } from "node:crypto";
import type { IncomingMessage } from "node:http";
import type { Duplex } from "node:stream";
import { Hocuspocus, type Connection, type Extension } from "@hocuspocus/server";
import { WebSocketServer, type WebSocket } from "ws";
import * as Y from "yjs";
import { ARTIFACT_LIMITS, ARTIFACT_ROUTES, LIVE_PEER_COLORS, cleanGuestName, nameKey, type Role } from "../../../../shared/artifacts.ts";
import { scrubAwareness } from "./awareness-scrub.ts";
import { createDocStore } from "./doc-store.ts";
import { artifactOf, LivePersistence } from "./persistence.ts";
import type { DocStore, DocVersionSink, LiveAccess, LiveDocRepo, LiveGrant, LiveNote, LivePeer } from "./types.ts";

/** One byte above this on a single socket message closes it. A single update may carry up to a whole document (a paste
 * of several images, a reconnect sending offline work), so it must pass one; the document size cap is the real limit. */
export const LIVE_MAX_MESSAGE_BYTES = ARTIFACT_LIMITS.docStateBytes + 64 * 1024;
/** The `onAuthenticationFailed` reason a reader gets when a room already holds `roomPeers` connections; any other
 * refusal is Hocuspocus's "permission-denied". */
export const LIVE_ROOM_FULL_REASON = "room-full";
/** The refusal and close reason for someone writing through an editable link faster than `GUEST_LIMITS` allow. */
export const LIVE_RATE_LIMITED_REASON = "rate-limited";
export const PRESENCE_MAX_BYTES = 2048;
/** Security: the presence entries one connection may hold; an editor has one, so a socket cannot flood a room with fake carets */
export const PRESENCE_MAX_CLIENTS = 4;
const PEER_COLORS: readonly string[] = LIVE_PEER_COLORS;

/**
 * Security: what one network address (an IPv6 /56), and all of an artifact's guests together, may send per window,
 * counted per frame before Hocuspocus queues it. It applies to every socket opened without a session and to link writers;
 * a member's socket has none of these. When an artifact's budget runs out only its heavier senders are stopped, so one
 * sender spread over many addresses cannot lock out the rest. The document size cap holds for all.
 */
export const GUEST_LIMITS = {
  windowMs: 60_000,
  /** one address can be a whole office or classroom behind one NAT, each typist sending ~1000 messages a minute */
  connectionsPerClient: 8,
  /** sockets open at once without a session, from one address: each may hold one frame of `messageBytes` in memory */
  socketsPerClient: 16,
  messagesPerClient: 6000,
  bytesPerClient: 12 * 1024 * 1024,
  messagesPerArtifact: 30_000,
  bytesPerArtifact: 48 * 1024 * 1024,
  /** one frame from a socket with no session, or from a link writer: an image of DOC_IMAGE_MAX_BYTES as a data URL with
   * room to spare, far below a member's LIVE_MAX_MESSAGE_BYTES */
  messageBytes: 2 * 1024 * 1024,
  /** how often a link writer's access is read again while it writes, so a change made elsewhere reaches it */
  recheckMs: 5_000,
  renamesPerMinute: 10,
};
export type GuestLimits = typeof GUEST_LIMITS;

export interface LiveContext {
  grant: LiveGrant;
  user: LivePeer;
  writable: boolean;
  /** writes only because the link edits: counted against GUEST_LIMITS and checked again while it writes */
  viaLink: boolean;
  /** whether the artifact's link edits, as last checked; sent to every connection so the owner's page can follow it */
  linkEdit: boolean;
  clientKey: string;
  checkedAt: number;
  /** a link writer's first change on this connection was preceded by keeping the document as it was */
  keptBase: boolean;
  renames: { n: number; endsAt: number };
  clients: Set<number>;
}

export interface LiveOptions {
  /** Verifies a live token from `POST /v1/artifacts/:id/live-token`; null when it is invalid or expired. */
  verifyLiveToken(token: string): LiveGrant | null | Promise<LiveGrant | null>;
  /** The viewer's role now, and whether the link edits, checked again on every connect and while a link writer writes,
   * so a token minted before a share change cannot outlive it. A bare role means the link does not edit. */
  currentRole?(grant: LiveGrant): Role | LiveAccess | Promise<Role | LiveAccess>;
  /** Who is connecting, for the per-client limits on link writers: a hash of the client's address. */
  clientKey?(req: IncomingMessage): string;
  /** Whether the upgrade request carries a signed-in session; a socket without one gets the guest frame size and limits.
   * Without this every socket counts as signed in. */
  signedIn?(req: IncomingMessage): boolean | Promise<boolean>;
  /** The names the owner and members of an artifact go by; a guest may not take one, or anything that reads like one. */
  reservedNames?(artifactId: string): string[] | Promise<string[]>;
  guestLimits?: Partial<GuestLimits>;
  now?: () => number;
  /** Origins allowed to open the live socket (the artifacts parent origins). */
  allowedOrigins: readonly string[];
  repo: LiveDocRepo;
  sink: DocVersionSink;
  maxDocBytes?: number;
  roomPeers?: number;
  snapshotEveryMs?: number;
  debounceMs?: number;
  maxDebounceMs?: number;
  log?: (msg: string, detail?: Record<string, unknown>) => void;
}

export interface Live {
  hocuspocus: Hocuspocus<LiveContext>;
  docStore: DocStore;
  persistence: LivePersistence;
  /** For the HTTP server's `upgrade` event; returns false when the request is not for the live socket. */
  handleUpgrade(req: IncomingMessage, socket: Duplex, head: Buffer): boolean;
  /** Drops every live connection to an artifact so each reconnects and is checked again (share change, takedown). */
  closeArtifact(id: string): void;
  /** Checks every live connection to an artifact again in place: a link writer whose link stopped editing becomes read
   * only at once, one with no access left is dropped, and every page hears whether the link edits now. */
  refreshArtifact(id: string): Promise<void>;
  /**
   * For a purge: drops every connection, unloads the documents and deletes their stored state, and makes sure no
   * pending store or snapshot can write them back. Resolves once `doc:<id>` and `room:<id>` are gone.
   */
  purgeArtifact(id: string): Promise<void>;
  destroy(): Promise<void>;
}

const WRITE_ROLES: ReadonlySet<Role> = new Set(["editor", "owner"]);

class RoomFull extends Error {
  readonly reason = LIVE_ROOM_FULL_REASON;
  constructor() { super("room full"); }
}

class RateLimited extends Error {
  readonly reason = LIVE_RATE_LIMITED_REASON;
  readonly code = 4429;
  constructor() { super("rate limited"); }
}

const accessOf = (value: Role | LiveAccess): LiveAccess => (typeof value === "string" ? { role: value, linkEdit: false } : value);

/** The documents on one socket whose grant is signed in: the only ones that may see collaborators' names. */
const namedDocs = new WeakMap<Request, Set<string>>();
/** Per socket: its client key, whether it was opened without a session, and whether a link writer authenticated on it. */
interface SocketState { key: string; anon: boolean; linkWriter: boolean; refusedAuths: number; dropped: number; droppedBytes: number }
const sockets = new WeakMap<Request, SocketState>();

/** The document a Hocuspocus frame is for (its first var-string) and its message type, or null when it cannot be read. */
function frameHead(frame: Uint8Array): { document: string; type: number } | null {
  let len = 0, shift = 0, at = 0;
  for (; at < frame.length && at < 5; at++) {
    len += (frame[at]! & 0x7f) * 2 ** shift;
    shift += 7;
    if (frame[at]! < 0x80) { at++; break; }
  }
  if (len > 64 || at + len >= frame.length) return null;
  return { document: new TextDecoder().decode(frame.subarray(at, at + len)).split("\0")[0] ?? "", type: frame[at + len]! };
}
/** Hocuspocus 4's Auth message type: a spent client may still present a token, so it is told why it is refused */
const AUTH_MESSAGE = 2;
const AUTH_FRAMES_WHILE_SPENT = 4;
const DROPPED_BEFORE_CLOSE = 50;

/** Whether a frame is a Yjs sync step 2 or update that adds something `document` does not have yet. */
function changesDocument(frame: Uint8Array, document: Y.Doc): boolean {
  try {
    const decoder = { pos: 0 };
    const uint = () => {
      let num = 0, mult = 1;
      for (;;) {
        const byte = frame[decoder.pos++];
        if (byte === undefined) throw new Error("truncated");
        num += (byte & 0x7f) * mult;
        if (byte < 0x80) return num;
        mult *= 128;
      }
    };
    const nameLength = uint();
    decoder.pos += nameLength;
    if (uint() !== 0) return false;
    const step = uint();
    if (step !== 1 && step !== 2) return false;
    const len = uint();
    return !Y.snapshotContainsUpdate(Y.snapshot(document), frame.subarray(decoder.pos, decoder.pos + len));
  } catch {
    return true;
  }
}

/** `guestName`: the name an anonymous visitor goes by, once it was allowed (a link writer's, not a member's); else Guest */
export function peerFor(grant: LiveGrant, socketId: string, guestName: string | null = null): LivePeer {
  const seed = grant.accountId ? `${grant.artifactId}:${grant.accountId}` : `anon:${socketId}`;
  const hash = createHash("sha256").update(seed).digest();
  const color = PEER_COLORS[hash[9] % PEER_COLORS.length];
  if (!grant.accountId) {
    const picked = grant.guest?.color && PEER_COLORS.includes(grant.guest.color) ? grant.guest.color : color;
    return { id: hash.subarray(0, 9).toString("base64url"), name: cleanGuestName(guestName) ?? "Guest", color: picked, guest: true };
  }
  return {
    id: hash.subarray(0, 9).toString("base64url"),
    name: grant.name?.trim().slice(0, 60) || "Collaborator",
    color,
    ...(grant.avatarUrl?.startsWith("https://") ? { avatarUrl: grant.avatarUrl } : {}),
  };
}

function send(connection: Connection, note: LiveNote): void {
  connection.sendStateless(JSON.stringify(note));
}

export function createLive(opts: LiveOptions): Live {
  const log = opts.log ?? ((msg, detail) => console.warn(`[artifacts-live] ${msg}`, detail ?? ""));
  const roomPeers = opts.roomPeers ?? ARTIFACT_LIMITS.roomPeers;
  const persistence = new LivePersistence({ repo: opts.repo, sink: opts.sink, maxBytes: opts.maxDocBytes, snapshotEveryMs: opts.snapshotEveryMs });

  const limits: GuestLimits = { ...GUEST_LIMITS, ...opts.guestLimits };
  const now = opts.now ?? Date.now;
  interface Use { messages: number; bytes: number }
  // one fixed window for every key, cleared at once when it ends, so no message pays for old keys
  let windowEndsAt = 0;
  const clientUse = new Map<string, Use>();
  const artifactUse = new Map<string, Use & { byClient: Map<string, Use> }>();
  function rotate() {
    const time = now();
    if (time < windowEndsAt) return;
    clientUse.clear();
    artifactUse.clear();
    windowEndsAt = time + limits.windowMs;
  }
  const overClient = (use: Use | undefined) => !!use && (use.messages > limits.messagesPerClient || use.bytes > limits.bytesPerClient);
  /** counts one frame against its client and its artifact; false when the client is spent, or the artifact is and this
   * client sends at least its share */
  function spend(clientKey: string, artifactId: string | null, bytes: number): boolean {
    rotate();
    let client = clientUse.get(clientKey);
    if (!client) clientUse.set(clientKey, (client = { messages: 0, bytes: 0 }));
    client.messages++;
    client.bytes += bytes;
    if (overClient(client)) return false;
    if (!artifactId) return true;
    let artifact = artifactUse.get(artifactId);
    if (!artifact) artifactUse.set(artifactId, (artifact = { messages: 0, bytes: 0, byClient: new Map() }));
    let mine = artifact.byClient.get(clientKey);
    if (!mine) artifact.byClient.set(clientKey, (mine = { messages: 0, bytes: 0 }));
    artifact.messages++; artifact.bytes += bytes; mine.messages++; mine.bytes += bytes;
    if (artifact.messages <= limits.messagesPerArtifact && artifact.bytes <= limits.bytesPerArtifact) return true;
    const senders = artifact.byClient.size;
    return mine.messages * senders < artifact.messages && mine.bytes * senders <= artifact.bytes;
  }
  const spent = (clientKey: string) => { rotate(); return overClient(clientUse.get(clientKey)); };
  const reserved = async (artifactId: string, name: string) => {
    const key = nameKey(name);
    if (!key || key === nameKey("Someone")) return true;
    return (await opts.reservedNames?.(artifactId) ?? []).some((taken) => nameKey(taken) === key);
  };
  /** the name a guest may go by on this connection: only a link writer picks one, and never one a member goes by */
  const allowedName = async (artifactId: string, name: unknown, viaLink: boolean) => {
    const clean = viaLink ? cleanGuestName(name) : null;
    return clean && !(await reserved(artifactId, clean)) ? clean : null;
  };
  const linkWriters = (clientKey: string) => {
    let n = 0;
    for (const document of hocuspocus.documents.values()) {
      for (const connection of document.connections.keys()) {
        const ctx = connection.context as LiveContext | undefined;
        if (ctx?.viaLink && ctx.clientKey === clientKey) n++;
      }
    }
    return n;
  };
  const resolve = async (grant: LiveGrant): Promise<LiveAccess> => accessOf(opts.currentRole ? await opts.currentRole(grant) : grant.role);

  /** applies access read again to an open connection; false when it was dropped */
  function apply(connection: Connection, documentName: string, access: LiveAccess): boolean {
    const ctx = connection.context as LiveContext;
    ctx.checkedAt = now();
    if (access.role === "none") {
      connection.close({ code: 4403, reason: "forbidden" });
      return false;
    }
    const member = WRITE_ROLES.has(access.role);
    const doc = artifactOf(documentName)?.kind === "doc";
    ctx.grant = { ...ctx.grant, role: access.role };
    ctx.viaLink = doc && !member && access.linkEdit;
    ctx.writable = member || ctx.viaLink;
    ctx.linkEdit = access.linkEdit;
    if (!ctx.viaLink && ctx.user.guest) ctx.user = { ...ctx.user, name: "Guest" };
    connection.readOnly = !ctx.writable || persistence.isFull(documentName);
    send(connection, { t: "me", user: ctx.user, writable: ctx.writable, linkEdit: ctx.linkEdit });
    return true;
  }

  const guard: Extension = {
    extensionName: "dusk-guard",
    priority: 1000,
    async onAuthenticate({ token, documentName, connectionConfig, socketId, instance, request }) {
      const target = artifactOf(documentName);
      if (!target || persistence.isPurged(documentName)) throw new Error("unknown document");
      const grant = await opts.verifyLiveToken(token);
      if (!grant || grant.artifactId !== target.id) throw new Error("forbidden");
      const { role, linkEdit } = await resolve(grant);
      if (role === "none") throw new Error("forbidden");
      // security: a live room (anything but a doc) is for signed-in people; a guest gets nothing there
      if (target.kind !== "doc" && grant.accountId === null) throw new Error("forbidden");
      const member = WRITE_ROLES.has(role);
      const viaLink = target.kind === "doc" && !member && linkEdit;
      const writable = member || viaLink;
      // owners and editors are invited people, so they are never turned away by link readers or writers filling the room
      const open = instance.documents.get(documentName);
      if (!member && open && open.getConnectionsCount() >= roomPeers) throw new RoomFull();
      const state = sockets.get(request);
      const clientKey = state?.key ?? "unknown";
      if (viaLink && (linkWriters(clientKey) >= limits.connectionsPerClient || spent(clientKey))) throw new RateLimited();
      if (viaLink && state) state.linkWriter = true;
      connectionConfig.readOnly = !writable || persistence.isFull(documentName);
      const guestName = grant.accountId === null ? await allowedName(target.id, grant.guest?.name, viaLink) : null;
      const context: LiveContext = { grant: { ...grant, role }, user: peerFor(grant, socketId, guestName), writable, viaLink, linkEdit, clientKey, checkedAt: now(),
        keptBase: false, renames: { n: 0, endsAt: 0 }, clients: new Set() };
      const named = namedDocs.get(request);
      if (grant.accountId !== null) named?.add(documentName);
      else named?.delete(documentName);
      return context;
    },
    async connected({ connection, documentName }) {
      const ctx = connection.context;
      if (persistence.isFull(documentName)) connection.readOnly = true;
      send(connection, { t: "me", user: ctx.user, writable: ctx.writable, linkEdit: ctx.linkEdit });
      if (persistence.isFull(documentName)) send(connection, { t: "full", full: true });
    },
    async beforeHandleMessage({ connection, documentName, document, update }) {
      const ctx = connection.context as LiveContext | undefined;
      if (!ctx?.viaLink || !ctx.writable) return;
      if (now() - ctx.checkedAt >= limits.recheckMs && !apply(connection, documentName, await resolve(ctx.grant))) throw new Error("forbidden");
      // security: the state before a link writer's first real change is kept as a version the owner can restore;
      // presence and sync frames that change nothing never cut one
      if (ctx.writable && !ctx.keptBase && changesDocument(update, document)) {
        ctx.keptBase = true;
        await persistence.keepBeforeGuests(documentName, document);
      }
    },
    async onStateless({ connection, payload }) {
      const ctx = connection.context as LiveContext | undefined;
      if (!ctx || ctx.grant.accountId !== null || !ctx.viaLink || payload.length > 512) return;
      let note: { t?: unknown; name?: unknown; color?: unknown };
      try { note = JSON.parse(payload); } catch { return; }
      if (note.t !== "name") return;
      const time = now();
      if (ctx.renames.endsAt <= time) ctx.renames = { n: 0, endsAt: time + 60_000 };
      if (++ctx.renames.n > limits.renamesPerMinute) return;
      const name = await allowedName(ctx.grant.artifactId, note.name, true);
      const color = typeof note.color === "string" && PEER_COLORS.includes(note.color) ? note.color : ctx.user.color;
      if (name) ctx.user = { ...ctx.user, name, color };
      send(connection, { t: "me", user: ctx.user, writable: ctx.writable, linkEdit: ctx.linkEdit });
    },
    async beforeHandleAwareness({ states, removedClients, connection, document }) {
      if (!connection) return;
      const ctx = connection.context as LiveContext;
      const ownedElsewhere = (id: number) => {
        for (const other of document.connections.keys()) if (other !== connection && (other.context as LiveContext | undefined)?.clients.has(id)) return true;
        return false;
      };
      for (const id of removedClients) if (!ctx.clients.has(id)) removedClients.delete(id);
      for (const id of removedClients) if (!states.has(id)) ctx.clients.delete(id);
      for (const [id, state] of states) {
        if (!ctx.clients.has(id)) {
          if (ownedElsewhere(id) || ctx.clients.size >= PRESENCE_MAX_CLIENTS) {
            states.delete(id);
            continue;
          }
          ctx.clients.add(id);
        }
        state.user = ctx.user;
        if (JSON.stringify(state).length > PRESENCE_MAX_BYTES) throw new Error("presence too large");
      }
    },
  };

  const hocuspocus = new Hocuspocus<LiveContext>({
    name: "dusk-artifacts",
    quiet: true,
    debounce: opts.debounceMs ?? 2000,
    maxDebounce: opts.maxDebounceMs ?? 10_000,
    unloadImmediately: false,
    extensions: [guard, persistence],
  });
  persistence.instance = hocuspocus;
  const docStore = createDocStore(hocuspocus, persistence);

  const wss = new WebSocketServer({ noServer: true, maxPayload: LIVE_MAX_MESSAGE_BYTES });
  // security: ws buffers a whole frame before anything else sees it, so a socket without a session gets a small one
  const guestWss = new WebSocketServer({ noServer: true, maxPayload: limits.messageBytes });
  const openAnon = new Map<string, number>();
  const allowed = new Set(opts.allowedOrigins);

  function handleUpgrade(req: IncomingMessage, socket: Duplex, head: Buffer): boolean {
    const path = (req.url ?? "").split("?")[0];
    if (path !== ARTIFACT_ROUTES.live) return false;
    const origin = req.headers.origin ?? "";
    if (!allowed.has(origin)) {
      log("live socket refused: origin", { origin });
      socket.end("HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n");
      return true;
    }
    void (async () => {
      let signedIn = true;
      try { signedIn = opts.signedIn ? await opts.signedIn(req) : true; } catch (error) {
        log("live socket: reading the session failed", { message: (error as Error).message });
        signedIn = false;
      }
      (signedIn ? wss : guestWss).handleUpgrade(req, socket, head, (ws: WebSocket) => accept(ws, req, !signedIn));
    })();
    return true;
  }

  function accept(ws: WebSocket, req: IncomingMessage, anon: boolean) {
    const headers = new Headers();
    for (const [k, v] of Object.entries(req.headers)) if (typeof v === "string") headers.set(k, v);
    const request = new Request(`http://${req.headers.host ?? "localhost"}${req.url ?? "/"}`, { headers });
    const named = new Set<string>();
    namedDocs.set(request, named);
    const state: SocketState = { key: opts.clientKey?.(req) ?? "unknown", anon, linkWriter: false, refusedAuths: 0, dropped: 0, droppedBytes: 0 };
    sockets.set(request, state);
    if (anon) {
      const open = openAnon.get(state.key) ?? 0;
      if (open >= limits.socketsPerClient) return void ws.close(4429, LIVE_RATE_LIMITED_REASON);
      openAnon.set(state.key, open + 1);
      ws.once("close", () => { const left = (openAnon.get(state.key) ?? 1) - 1; if (left > 0) openAnon.set(state.key, left); else openAnon.delete(state.key); });
    }
    // security invariant: presence reaches a socket with names only for documents a signed-in grant opened on it;
    // anonymous link or public viewers get "Someone" and a colour. It filters at the socket, default deny, because
    // Hocuspocus sends the first awareness snapshot from the Connection constructor, before any hook runs.
    const send = ws.send.bind(ws) as (data: unknown, ...rest: unknown[]) => void;
    ws.send = ((data: unknown, ...rest: unknown[]) =>
      send(data instanceof Uint8Array ? scrubAwareness(data, (name) => named.has(name), PEER_COLORS) : data, ...rest)) as typeof ws.send;
    const client = hocuspocus.handleConnection(ws, request);
    ws.on("message", (data: Buffer, isBinary: boolean) => {
      if (!isBinary) return;
      const frame = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
      // security: a guest's frame is sized and counted before Hocuspocus queues it
      if (state.anon || state.linkWriter) {
        if (frame.byteLength > limits.messageBytes) return void ws.close(4413, "too-large");
        const head = frameHead(frame);
        if (!spend(state.key, artifactOf(head?.document ?? "")?.id ?? null, frame.byteLength)) {
          // its token still goes through, so onAuthenticate can refuse it with the reason and the page can say so; the
          // rest is dropped, and a socket that keeps sending is closed
          if (head?.type !== AUTH_MESSAGE || ++state.refusedAuths > AUTH_FRAMES_WHILE_SPENT) {
            state.droppedBytes += frame.byteLength;
            if (++state.dropped > DROPPED_BEFORE_CLOSE || state.droppedBytes > limits.messageBytes) ws.close(4429, LIVE_RATE_LIMITED_REASON);
            return;
          }
        }
      }
      client.handleMessage(frame);
    });
    ws.on("pong", () => client.touch());
    ws.on("close", (code: number, reason: Buffer) => client.handleClose({ code, reason: reason.toString() }));
    ws.on("error", (error: Error) => log("live socket error", { message: error.message }));
  }

  return {
    hocuspocus,
    docStore,
    persistence,
    handleUpgrade,
    closeArtifact(id) {
      hocuspocus.closeConnections(`doc:${id}`);
      hocuspocus.closeConnections(`room:${id}`);
    },
    async refreshArtifact(id) {
      for (const name of [`doc:${id}`, `room:${id}`]) {
        const document = hocuspocus.documents.get(name);
        if (!document) continue;
        await Promise.all([...document.connections.keys()].map(async (connection) => {
          const ctx = connection.context as LiveContext | undefined;
          if (ctx) apply(connection, name, await resolve(ctx.grant));
        }));
      }
    },
    async purgeArtifact(id) {
      persistence.forget(id);
      const names = [`doc:${id}`, `room:${id}`];
      for (const name of names) hocuspocus.closeConnections(name);
      await Promise.all(names.map(async (name) => {
        await hocuspocus.loadingDocuments.get(name)?.catch(() => null);
        const pending = `onStoreDocument-${name}`;
        if (hocuspocus.debouncer.isDebounced(pending)) await hocuspocus.debouncer.executeNow(pending);
        for (let i = 0; i < 500 && hocuspocus.documents.has(name); i++) {
          const document = hocuspocus.documents.get(name)!;
          if (hocuspocus.shouldUnloadDocument(document)) await hocuspocus.unloadDocument(document);
          else await new Promise((r) => setTimeout(r, 10));
        }
        await hocuspocus.unloadingDocuments.get(name);
        if (hocuspocus.documents.has(name)) log("purge: document still loaded after 5s", { name });
      }));
      await Promise.all(names.map((name) => opts.repo.remove(name)));
    },
    async destroy() {
      hocuspocus.flushPendingStores();
      hocuspocus.closeConnections();
      for (const server of [wss, guestWss]) {
        for (const ws of server.clients) ws.terminate();
        server.close();
      }
      await Promise.all(hocuspocus.unloadingDocuments.values());
    },
  };
}
