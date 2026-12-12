import { createHash } from "node:crypto";
import type { IncomingMessage } from "node:http";
import type { Duplex } from "node:stream";
import { Hocuspocus, type Connection, type Extension } from "@hocuspocus/server";
import { WebSocketServer, type WebSocket } from "ws";
import { ARTIFACT_LIMITS, ARTIFACT_ROUTES, LIVE_PEER_COLORS, cleanGuestName, type Role } from "../../../../shared/artifacts.ts";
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
 * Security: what one network address, and all link writers of one artifact together, may send while writing through an
 * editable link, per window. A member's or the owner's socket has none of these; the document size cap holds for all.
 */
export const GUEST_LIMITS = {
  windowMs: 60_000,
  /** one address can be a whole office or classroom behind one NAT, each typist sending ~1000 messages a minute */
  connectionsPerClient: 8,
  messagesPerClient: 6000,
  bytesPerClient: 12 * 1024 * 1024,
  messagesPerArtifact: 30_000,
  bytesPerArtifact: 48 * 1024 * 1024,
  /** one message: an image of DOC_IMAGE_MAX_BYTES as a data URL with room to spare, far below a member's */
  messageBytes: 2 * 1024 * 1024,
  /** how often a link writer's access is read again while it writes, so a change made elsewhere reaches it */
  recheckMs: 5_000,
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

class TooLarge extends Error {
  readonly reason = "too-large";
  readonly code = 4413;
  constructor() { super("message too large for a link writer"); }
}

const accessOf = (value: Role | LiveAccess): LiveAccess => (typeof value === "string" ? { role: value, linkEdit: false } : value);

/** The documents on one socket whose grant is signed in: the only ones that may see collaborators' names. */
const namedDocs = new WeakMap<Request, Set<string>>();
const clientKeys = new WeakMap<Request, string>();

export function peerFor(grant: LiveGrant, socketId: string): LivePeer {
  const seed = grant.accountId ? `${grant.artifactId}:${grant.accountId}` : `anon:${socketId}`;
  const hash = createHash("sha256").update(seed).digest();
  const color = PEER_COLORS[hash[9] % PEER_COLORS.length];
  if (!grant.accountId) {
    const picked = grant.guest?.color && PEER_COLORS.includes(grant.guest.color) ? grant.guest.color : color;
    return { id: hash.subarray(0, 9).toString("base64url"), name: cleanGuestName(grant.guest?.name) ?? "Guest", color: picked, guest: true };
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
  const windows = new Map<string, { messages: number; bytes: number; endsAt: number }>();
  /** counts one message from a link writer against its client and its artifact; false once either is spent */
  function spend(clientKey: string, artifactId: string, bytes: number, count: boolean): boolean {
    const time = now();
    if (windows.size > 10_000) for (const [key, w] of windows) if (w.endsAt <= time) windows.delete(key);
    const windowOf = (key: string) => {
      let w = windows.get(key);
      if (!w || w.endsAt <= time) windows.set(key, (w = { messages: 0, bytes: 0, endsAt: time + limits.windowMs }));
      return w;
    };
    const client = windowOf(`c:${clientKey}`), artifact = windowOf(`a:${artifactId}`);
    if (count) {
      client.messages++; client.bytes += bytes;
      artifact.messages++; artifact.bytes += bytes;
    }
    return client.messages <= limits.messagesPerClient && client.bytes <= limits.bytesPerClient
      && artifact.messages <= limits.messagesPerArtifact && artifact.bytes <= limits.bytesPerArtifact;
  }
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
    ctx.grant = { ...ctx.grant, role: access.role };
    ctx.writable = member || access.linkEdit;
    ctx.viaLink = !member && access.linkEdit;
    ctx.linkEdit = access.linkEdit;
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
      const member = WRITE_ROLES.has(role);
      const viaLink = !member && linkEdit;
      const writable = member || viaLink;
      // owners and editors are invited people, so they are never turned away by link readers or writers filling the room
      const open = instance.documents.get(documentName);
      if (!member && open && open.getConnectionsCount() >= roomPeers) throw new RoomFull();
      const clientKey = clientKeys.get(request) ?? "unknown";
      if (viaLink && (linkWriters(clientKey) >= limits.connectionsPerClient || !spend(clientKey, target.id, 0, false))) throw new RateLimited();
      connectionConfig.readOnly = !writable || persistence.isFull(documentName);
      const context: LiveContext = { grant: { ...grant, role }, user: peerFor(grant, socketId), writable, viaLink, linkEdit, clientKey, checkedAt: now(), clients: new Set() };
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
      if (update.byteLength > limits.messageBytes) throw new TooLarge();
      if (!spend(ctx.clientKey, ctx.grant.artifactId, update.byteLength, true)) throw new RateLimited();
      if (now() - ctx.checkedAt >= limits.recheckMs && !apply(connection, documentName, await resolve(ctx.grant))) throw new Error("forbidden");
      // security: the state before link writers change it is kept as a version the owner can restore
      if (ctx.writable && artifactOf(documentName)?.kind === "doc") await persistence.keepBeforeGuests(documentName, document);
    },
    async onStateless({ connection, payload }) {
      const ctx = connection.context as LiveContext | undefined;
      if (!ctx || ctx.grant.accountId !== null || payload.length > 512) return;
      let note: { t?: unknown; name?: unknown; color?: unknown };
      try { note = JSON.parse(payload); } catch { return; }
      if (note.t !== "name") return;
      const name = cleanGuestName(note.name);
      if (!name) return;
      const color = typeof note.color === "string" && PEER_COLORS.includes(note.color) ? note.color : ctx.user.color;
      ctx.user = { ...ctx.user, name, color };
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
    wss.handleUpgrade(req, socket, head, (ws: WebSocket) => {
      const headers = new Headers();
      for (const [k, v] of Object.entries(req.headers)) if (typeof v === "string") headers.set(k, v);
      const request = new Request(`http://${req.headers.host ?? "localhost"}${req.url ?? "/"}`, { headers });
      const named = new Set<string>();
      namedDocs.set(request, named);
      clientKeys.set(request, opts.clientKey?.(req) ?? "unknown");
      // security invariant: presence reaches a socket with names only for documents a signed-in grant opened on it;
      // anonymous link or public viewers get "Someone" and a colour. It filters at the socket, default deny, because
      // Hocuspocus sends the first awareness snapshot from the Connection constructor, before any hook runs.
      const send = ws.send.bind(ws) as (data: unknown, ...rest: unknown[]) => void;
      ws.send = ((data: unknown, ...rest: unknown[]) =>
        send(data instanceof Uint8Array ? scrubAwareness(data, (name) => named.has(name), PEER_COLORS) : data, ...rest)) as typeof ws.send;
      const client = hocuspocus.handleConnection(ws, request);
      ws.on("message", (data: Buffer, isBinary: boolean) => {
        if (isBinary) client.handleMessage(new Uint8Array(data.buffer, data.byteOffset, data.byteLength));
      });
      ws.on("pong", () => client.touch());
      ws.on("close", (code: number, reason: Buffer) => client.handleClose({ code, reason: reason.toString() }));
      ws.on("error", (error: Error) => log("live socket error", { message: error.message }));
    });
    return true;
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
      for (const ws of wss.clients) ws.terminate();
      wss.close();
      await Promise.all(hocuspocus.unloadingDocuments.values());
    },
  };
}
