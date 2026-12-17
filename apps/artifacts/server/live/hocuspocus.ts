import { createHash } from "node:crypto";
import type { IncomingMessage } from "node:http";
import type { Duplex } from "node:stream";
import { Hocuspocus, type Connection, type Extension } from "@hocuspocus/server";
import { WebSocketServer, type WebSocket } from "ws";
import { ARTIFACT_LIMITS, ARTIFACT_ROUTES, type Role } from "../../../../shared/artifacts.ts";
import { scrubAwareness } from "./awareness-scrub.ts";
import { createDocStore } from "./doc-store.ts";
import { artifactOf, LivePersistence } from "./persistence.ts";
import type { DocStore, DocVersionSink, LiveDocRepo, LiveGrant, LiveNote, LivePeer } from "./types.ts";

/** One byte above this on a single socket message closes it. A single update may carry up to a whole document (a paste
 * of several images, a reconnect sending offline work), so it must pass one; the document size cap is the real limit. */
export const LIVE_MAX_MESSAGE_BYTES = ARTIFACT_LIMITS.docStateBytes + 64 * 1024;
/** The `onAuthenticationFailed` reason a reader gets when a room already holds `roomPeers` connections; any other
 * refusal is Hocuspocus's "permission-denied". */
export const LIVE_ROOM_FULL_REASON = "room-full";
export const PRESENCE_MAX_BYTES = 2048;
/** Security: the presence entries one connection may hold; an editor has one, so a socket cannot flood a room with fake carets */
export const PRESENCE_MAX_CLIENTS = 4;
const PEER_COLORS = ["#E5484D", "#F76B15", "#D6A100", "#30A46C", "#12A594", "#0090FF", "#6E56CF", "#D6409F"];

export interface LiveContext {
  grant: LiveGrant;
  user: LivePeer;
  writable: boolean;
  clients: Set<number>;
}

export interface LiveOptions {
  /** Verifies a live token from `POST /v1/artifacts/:id/live-token`; null when it is invalid or expired. */
  verifyLiveToken(token: string): LiveGrant | null | Promise<LiveGrant | null>;
  /** The viewer's role now, checked again on every connect so a token minted before a share change cannot outlive it. */
  currentRole?(grant: LiveGrant): Role | Promise<Role>;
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

/** The documents on one socket whose grant is signed in: the only ones that may see collaborators' names. */
const namedDocs = new WeakMap<Request, Set<string>>();

export function peerFor(grant: LiveGrant, socketId: string): LivePeer {
  const seed = grant.accountId ? `${grant.artifactId}:${grant.accountId}` : `anon:${socketId}`;
  const hash = createHash("sha256").update(seed).digest();
  return {
    id: hash.subarray(0, 9).toString("base64url"),
    name: grant.accountId ? (grant.name?.trim().slice(0, 60) || "Collaborator") : "Guest",
    color: PEER_COLORS[hash[9] % PEER_COLORS.length],
    ...(grant.accountId && grant.avatarUrl?.startsWith("https://") ? { avatarUrl: grant.avatarUrl } : {}),
  };
}

function send(connection: Connection, note: LiveNote): void {
  connection.sendStateless(JSON.stringify(note));
}

export function createLive(opts: LiveOptions): Live {
  const log = opts.log ?? ((msg, detail) => console.warn(`[artifacts-live] ${msg}`, detail ?? ""));
  const roomPeers = opts.roomPeers ?? ARTIFACT_LIMITS.roomPeers;
  const persistence = new LivePersistence({ repo: opts.repo, sink: opts.sink, maxBytes: opts.maxDocBytes, snapshotEveryMs: opts.snapshotEveryMs });

  const guard: Extension = {
    extensionName: "dusk-guard",
    priority: 1000,
    async onAuthenticate({ token, documentName, connectionConfig, socketId, instance, request }) {
      const target = artifactOf(documentName);
      if (!target || persistence.isPurged(documentName)) throw new Error("unknown document");
      const grant = await opts.verifyLiveToken(token);
      if (!grant || grant.artifactId !== target.id) throw new Error("forbidden");
      const role = opts.currentRole ? await opts.currentRole(grant) : grant.role;
      if (role === "none") throw new Error("forbidden");
      const writable = WRITE_ROLES.has(role);
      // owners and editors are invited people, so they are never turned away by link readers filling the room
      const open = instance.documents.get(documentName);
      if (!writable && open && open.getConnectionsCount() >= roomPeers) throw new RoomFull();
      connectionConfig.readOnly = !writable || persistence.isFull(documentName);
      const context: LiveContext = { grant: { ...grant, role }, user: peerFor(grant, socketId), writable, clients: new Set() };
      const named = namedDocs.get(request);
      if (grant.accountId !== null) named?.add(documentName);
      else named?.delete(documentName);
      return context;
    },
    async connected({ connection, documentName }) {
      const ctx = connection.context;
      if (persistence.isFull(documentName)) connection.readOnly = true;
      send(connection, { t: "me", user: ctx.user, writable: ctx.writable });
      if (persistence.isFull(documentName)) send(connection, { t: "full", full: true });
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
