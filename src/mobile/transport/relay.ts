import { base64url, seal, subtle, unbase64, unsealRaw, utf8 } from "./link-crypto";

export type RelayFrame = {
  t: string;
  r: string;
  ts?: number;
  method?: string;
  path?: string;
  headers?: Record<string, string>;
  status?: number;
  end?: boolean;
  d?: string;
  b?: Uint8Array;
  message?: string;
  /** on a "head" frame: when the server's link process started, in the link service's time */
  since?: number;
  /** a control op and its answer (ctl frames), and a reply's byte count (marks and ends) */
  op?: string;
  data?: unknown;
  ok?: boolean;
  error?: string;
  n?: number;
};

export type FrameGuard = (iv: string, ts: unknown) => boolean;
const randomId = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (byte) => "abcdefghijklmnopqrstuvwxyz234567"[byte & 31]).join("");
const SKEW_MS = 5 * 60_000;
/** a relay run with nothing in flight this long stops reading: with the direct path up the relay only carries signaling */
export const RELAY_IDLE_MS = 60_000;
/** frames are stamped and checked in the link service's time (its Date header), the same way the app and the server
 * do, so a phone whose clock is minutes off still talks; under RELAY_CLOCK_SLACK_MS the phone keeps its own clock */
const RELAY_CLOCK_SLACK_MS = 3000;
let relayOffsetMs = 0;
export function noteRelayDate(value: string | null, now = Date.now()): void {
  const at = Date.parse(value ?? "");
  if (!Number.isFinite(at)) return;
  const offset = at + 500 - now;
  relayOffsetMs = Math.abs(offset) < RELAY_CLOCK_SLACK_MS ? 0 : offset;
}
export const relayNow = (): number => Date.now() + relayOffsetMs;

export function frameGuard(now = relayNow): FrameGuard {
  const seen = new Map<string, number>();
  return (iv, ts) => {
    const time = now();
    if (typeof ts !== "number" || !Number.isFinite(ts) || Math.abs(time - ts) > SKEW_MS || seen.has(iv)) return false;
    seen.set(iv, time);
    for (const [key, at] of seen) { if (time - at <= 2 * SKEW_MS) break; seen.delete(key); }
    return true;
  };
}

export function sealFrame(key: Uint8Array, channel: string, direction: "to-vps" | "to-app", frame: RelayFrame): Promise<string> {
  return seal(key, `${channel}|${direction}`, utf8(JSON.stringify({ ...frame, ts: relayNow() })));
}

/** `sealed` is base64url (relay) or bytes (the direct path); the guard keys on the iv either way, so one guard covers both */
export async function openFrame(key: Uint8Array, channel: string, direction: "to-vps" | "to-app", sealed: string | Uint8Array, guard: FrameGuard): Promise<RelayFrame | null> {
  const raw = typeof sealed === "string" ? unbase64(sealed) : sealed;
  const plain = await unsealRaw(key, `${channel}|${direction}`, raw);
  const frame: RelayFrame = plain[0] === 1 && plain.length >= 21
    ? { t: "bytes", r: new TextDecoder().decode(plain.slice(1, 13)), ts: new DataView(plain.buffer, plain.byteOffset, plain.byteLength).getFloat64(13), b: plain.slice(21) }
    : JSON.parse(new TextDecoder().decode(plain));
  return guard(typeof sealed === "string" ? sealed.slice(0, 16) : base64url(sealed.subarray(0, 12)), frame.ts) ? frame : null;
}

export async function readFrameBatches(response: Response, receive: (frames: string[]) => Promise<void>): Promise<void> {
  if (!response.body) throw new Error("missing relay stream");
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let text = "";
  const line = async (value: string) => {
    if (!value.trim()) return;
    const batch: unknown = JSON.parse(value);
    if (!batch || typeof batch !== "object" || !("frames" in batch) || !Array.isArray(batch.frames) || !batch.frames.every((frame) => typeof frame === "string")) throw new Error("invalid relay batch");
    await receive(batch.frames);
  };
  try {
    for (;;) {
      const chunk = await reader.read();
      text += decoder.decode(chunk.value, { stream: !chunk.done });
      let at: number;
      while ((at = text.indexOf("\n")) >= 0) { await line(text.slice(0, at)); text = text.slice(at + 1); }
      if (text.length > 24 * 1024 * 1024) throw new Error("relay batch too large");
      if (chunk.done) { await line(text); break; }
    }
  } finally { await reader.cancel().catch(() => {}); reader.releaseLock(); }
}

/** The way to the server changed under an open event stream (the direct link took over, or a relay read broke): its
 * reader may open it again at once from the last event it got (Last-Event-ID), and the server replays what was missed */
export class StreamMovedError extends Error {
  constructor() { super("the event stream's way to the server changed"); this.name = "StreamMovedError"; }
}

/** The relay no longer has this channel (the phone was removed, or the server left the relay): pairing again is the
 * only way back, where any other failure is a connection that may return. */
export class RelayGoneError extends Error {
  constructor() {
    super("relay channel gone");
    this.name = "RelayGoneError";
  }
}

export interface RelayChannel {
  request(method: string, path: string, headers?: HeadersInit, body?: Uint8Array | null, signal?: AbortSignal, onBodyProgress?: (sent: number, total: number) => void): Promise<Response>;
  close(): void;
  /** one sealed control op to the server's link agent and its answer (the relay's own channel only) */
  control?(op: string, data: unknown, signal?: AbortSignal): Promise<RelayFrame>;
}

/** a reply's body ended or broke in a way that means bytes went missing: it fails rather than end short */
export const LOST_REPLY = "Part of this reply was lost on the way. Try again.";
/** the waits before a failed post or read goes again: within FIRST_RETRY_MS, then about 1 s, 4 s and 8 s (spread) */
export const RELAY_RETRY_MS = [0, 1000, 4000, 8000];
/** the first retry comes at a random moment within this, so phones that lost the same node do not all return at once */
export const FIRST_RETRY_MS = 250;
/** a post or a read failing this long ends the link and what waits on it */
export const RELAY_GIVE_UP_MS = 30_000;
/** a streamed read lasts 25 s (wait=25); the next goes out this long into it and takes over, as the agent's do */
export const STREAM_AHEAD_MS = 21_000;
const STREAM_WAIT_MS = 25_000;
/** a read with no answer in this long is given up and dialled again */
const READ_CONNECT_MS = 40_000;
/** an answer waits this long from when its request reached the relay, or eight round trips on a slow network, at most
 * HEAD_MAX_MS */
export const HEAD_MS = 15_000;
export const HEAD_MAX_MS = 30_000;
export const answerWaitMs = (rttMs: number | null, floor = HEAD_MS): number => Math.min(HEAD_MAX_MS, Math.max(floor, (rttMs ?? 0) * 8));
/** how many times a GET left unanswered by a broken read is asked again */
export const RELAY_ASK_AGAIN = 4;
/** a wait between half and all of `ms`, so phones that lost the same node do not all come back in the same instant */
export const spread = (ms: number, random = Math.random): number => Math.round(ms * (0.5 + random() / 2));
/** answers that end the request at once: the server is not reading its relay (asleep or off), or the relay is full */
const FINAL_CODES = new Set(["server_away", "relay_busy"]);
/** how long to wait before trying again after `status`, or null when the answer is final. A timeout or a proxy that lost
 * the relay is tried again on the usual steps; a busy or rate-limited answer only after the wait it names */
export function retryAfter(status: number, headers: Headers, text: string): number | null {
  if (status === 408 || status === 502 || status === 504) return 0;
  if (status !== 429 && status !== 503) return null;
  let code: unknown;
  try { code = (JSON.parse(text) as { code?: unknown } | null)?.code; } catch { /* not json */ }
  if (typeof code === "string" && FINAL_CODES.has(code)) return null;
  const seconds = Number(headers.get("retry-after") ?? "");
  return headers.has("retry-after") && Number.isFinite(seconds) && seconds >= 0 ? seconds * 1000 : null;
}
const pause = (ms: number, signal: AbortSignal) => new Promise<void>((resolve) => {
  if (ms <= 0 || signal.aborted) { resolve(); return; }
  const done = () => { clearTimeout(timer); signal.removeEventListener("abort", done); resolve(); };
  const timer = setTimeout(done, ms);
  signal.addEventListener("abort", done, { once: true });
});

/** One run of posts and reads under one epoch. A post that fails goes again with the same seq (the relay keeps the
 * first copy), a read that fails dials again; only one failing past RELAY_GIVE_UP_MS ends the run, and the next request
 * starts another under a new epoch, which the relay reads as the writer restarting. */
type Link = { abort: AbortController; epoch: string; seq: number; posts: Promise<void>; polling: boolean; outbox: Outbox | null; reading: AbortController | null };
type Outbox = { frames: RelayFrame[]; size: number; waiters: Array<{ resolve(): void; reject(error: unknown): void }> };
/** The link service takes 1-256 frames and 4 MiB per POST; a batch stays well under both. `size` counts the `d` text. */
const MAX_POST_FRAMES = 64;
const MAX_POST_SIZE = 1024 * 1024;
type Pending = {
  link: Link; at: number; head(frame: RelayFrame): void; data(bytes: Uint8Array): void; mark?(n: unknown): void; end(n?: unknown): void; fail(error: unknown): void;
  ctl?(frame: RelayFrame): void;
  /** a read broke mid-stream: frames for this request may be gone */
  lost?(): void;
};
/** `now` and `random` drive the retry budget and its spread */
export type RelayTiming = { retryMs?: number[]; giveUpMs?: number; aheadMs?: number; headMs?: number; now?: () => number; random?: () => number };

/** `guard`: the channel's replay guard, shared with its direct path (direct.ts) */
export function open(base: string, channel: string, token: string, key: Uint8Array, guard: FrameGuard = frameGuard(), timing: RelayTiming = {}): RelayChannel {
  subtle();
  const { retryMs = RELAY_RETRY_MS, giveUpMs = RELAY_GIVE_UP_MS, aheadMs = STREAM_AHEAD_MS, headMs: headFloor = HEAD_MS, now = Date.now, random = Math.random } = timing;
  const root = new URL(base);
  if (!["http:", "https:"].includes(root.protocol) || root.username || root.password || root.pathname !== "/" || root.search || root.hash || !/^[a-z2-7]{10}$/.test(channel) || key.length !== 32) throw new Error("invalid relay route");
  // the link service may run on several nodes; the channel lives on its server's node. any node answers where that is
  // (GET /v1/channels/<id>/node), so a failed or unanswered request asks again and the next one goes there
  let node = root.origin, route = `${node}/v1/channels/${channel}`;
  let known: string[] = [], locating: Promise<void> | null = null, lastLocate = 0;
  const postFetch = fetch;
  const streamFetch = typeof window === "undefined" ? fetch : (window as Window & { CapacitorWebFetch?: typeof fetch }).CapacitorWebFetch ?? window.fetch;
  const pending = new Map<string, Pending>();
  let link: Link | null = null;
  let closed = false;
  let gone = false;
  let agentSince: number | null = null;
  // the round trip is how long a read takes to be answered: the relay answers one at once and never holds it, where a
  // post's time also counts its upload and any wait for the relay's share. the least of the last few drops a slow dial
  const trips: number[] = [];
  const headMs = () => answerWaitMs(trips.length ? Math.min(...trips) : null, headFloor);
  let idleTimer: ReturnType<typeof setTimeout> | undefined;
  const settled = () => {
    if (pending.size || !link) return;
    const on = link;
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => { if (!pending.size && link === on) { link = null; on.abort.abort(); } }, RELAY_IDLE_MS);
  };

  const drop = (broken: Link, error: unknown = new Error("relay closed")) => {
    if (link === broken) link = null;
    broken.abort.abort();
    for (const request of Array.from(pending.values())) if (request.link === broken) request.fail(error);
  };
  const close = () => {
    closed = true;
    clearTimeout(idleTimer);
    if (link) drop(link);
  };
  const originOf = (value: unknown) => { try { const url = new URL(String(value)); return ["http:", "https:"].includes(url.protocol) ? url.origin : null; } catch { return null; } };
  /** asks the node it was given, then nodes it heard of, where the channel lives; a 404 there means it is really gone */
  const relocate = () => {
    if (locating || closed || Date.now() - lastLocate < 10_000) return locating ?? Promise.resolve();
    lastLocate = Date.now();
    locating = (async () => {
      for (const at of new Set([root.origin, ...known])) {
        try {
          const response = await postFetch(`${at}/v1/channels/${channel}/node`, { headers: { Authorization: `Bearer ${token}` }, credentials: "omit", redirect: "error", signal: AbortSignal.timeout(8000) });
          if (response.status === 404 && at === root.origin) { gone = true; return; }
          if (!response.ok) continue;
          const body = await response.json() as { url?: string; nodes?: Array<{ url?: string }> };
          if ((body.nodes?.length ?? 0) < 2) return;
          known = (body.nodes ?? []).map((item) => originOf(item.url)).filter((url): url is string => !!url).slice(0, 16);
          const url = originOf(body.url);
          // the link keeps its requests: posts find the new node through its 409, and the read dials there afresh
          if (url && (url === root.origin || known.includes(url)) && url !== node) { node = url; route = `${node}/v1/channels/${channel}`; link?.reading?.abort(new Error("relay moved")); }
          return;
        } catch { /* the next node */ }
      }
    })().finally(() => { locating = null; });
    return locating;
  };
  /** a node that is not the server's home refuses its channel's traffic with 409 and where it lives (code "moved"): the
   * phone goes there and sends again, so a first request is not lost to the node the pairing named. Only the node it was
   * given or one that node listed is followed. `used`: the route that was refused; another call may have moved already. */
  const follow = (text: string, used: string): boolean => {
    if (route !== used) return true;
    let body: { code?: unknown; url?: unknown; nodes?: unknown };
    try { body = JSON.parse(text); } catch { return false; }
    if (body?.code !== "moved") return false;
    const listed = (Array.isArray(body.nodes) ? body.nodes : []).map((item) => originOf((item as { url?: unknown } | null)?.url)).filter((url): url is string => !!url).slice(0, 16);
    const url = originOf(body.url);
    if (!url || url === node || (url !== root.origin && !listed.includes(url) && !known.includes(url))) return false;
    if (listed.length) known = listed;
    node = url; route = `${node}/v1/channels/${channel}`;
    return true;
  };
  /** the relay answers 404 for a channel it does not have, whatever the token; a node it moved to may not be the one asked */
  const refused = (status: number) => {
    void relocate();
    if (status !== 404) return new Error(`relay ${status}`);
    if (node !== root.origin) return new Error("relay moved");
    gone = true;
    return new RelayGoneError();
  };
  /** the next wait after `tries` failures since `since` (at least `floor`), or null once that would pass RELAY_GIVE_UP_MS */
  const backoff = (tries: number, since: number, floor = 0): number | null => {
    const step = retryMs[Math.min(tries, retryMs.length - 1)];
    // a wait the relay named is kept, with up to a fifth more so phones told the same do not return together
    const ms = Math.max(Math.round(floor * (1 + random() / 5)), step ? spread(step, random) : Math.round(random() * FIRST_RETRY_MS));
    return now() - since + ms > giveUpMs ? null : ms;
  };
  // learn the other nodes now, while the one it was given answers: after that node dies is too late to ask it
  void relocate();
  const startLink = (): Link => ({ abort: new AbortController(), epoch: randomId(), seq: 0, posts: Promise.resolve(), polling: false, outbox: null, reading: null });
  const post = (on: Link, frames: RelayFrame[]) => new Promise<void>((resolve, reject) => {
    const waiter = { resolve, reject };
    const size = frames.reduce((sum, frame) => sum + (frame.d?.length ?? 0), 0);
    const waiting = on.outbox;
    if (waiting && waiting.frames.length + frames.length <= MAX_POST_FRAMES && waiting.size + size <= MAX_POST_SIZE) {
      waiting.frames.push(...frames);
      waiting.size += size;
      waiting.waiters.push(waiter);
      return;
    }
    const box: Outbox = { frames: [...frames], size, waiters: [waiter] };
    on.outbox = box;
    const next = sendBox(on, box);
    on.posts = next.catch((error) => drop(on, error instanceof Error && !on.abort.signal.aborted ? error : undefined));
    next.then(() => { for (const one of box.waiters) one.resolve(); }, (error) => { for (const one of box.waiters) one.reject(error); });
  });
  const sendBox = (on: Link, box: Outbox): Promise<void> => {
    return on.posts.then(async () => {
      if (on.outbox === box) on.outbox = null;
      if (on.abort.signal.aborted) throw new Error("relay closed");
      const sealed = await Promise.all(box.frames.map((frame) => sealFrame(key, channel, "to-vps", frame)));
      const body = JSON.stringify({ frames: sealed, epoch: on.epoch, seq: on.seq++ });
      // a slow network moves a big post slowly: it gets a second per 16 KiB past the usual wait
      const waitMs = HEAD_MS + Math.ceil(body.length / 16);
      const attempt = async () => {
        const used = route;
        const response = await postFetch(`${used}/to-vps`, {
          method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
          body, credentials: "omit", redirect: "error",
          signal: AbortSignal.any([on.abort.signal, AbortSignal.timeout(waitMs)]),
        });
        return { response, used, text: await response.text() };
      };
      const since = now();
      for (let tries = 0; ; tries += 1) {
        let failure: unknown, sent: Awaited<ReturnType<typeof attempt>> | null = null, floor = 0;
        try {
          sent = await attempt();
          // dropping the link on a move would fail this very request, so it is kept: the post goes again to the node it lives on
          if (sent.response.status === 409 && follow(sent.text, sent.used)) sent = await attempt();
        } catch (error) {
          if (on.abort.signal.aborted) throw error;
          failure = error;
        }
        if (sent) {
          noteRelayDate(sent.response.headers.get("date"));
          if (sent.response.ok) { exposed = true; return; }
          const after = retryAfter(sent.response.status, sent.response.headers, sent.text);
          if (after === null) throw refused(sent.response.status);
          floor = after;
          failure = refused(sent.response.status);
        }
        if (tries === 0) void relocate();
        const wait = backoff(tries, since, floor);
        if (wait === null) throw failure;
        await pause(wait, on.abort.signal);
        if (on.abort.signal.aborted) throw new Error("relay closed");
      }
    });
  };
  /** something went out since the last loss was handled (a post the relay took, a read it answered), so a failing read
   * may have taken frames: one cut that breaks a read and the read after it is handled once */
  let exposed = true;
  /** GETs to ask again once a read is answered: asked before then, their answer could go to a read already lost */
  const reasks = new Set<() => void>();
  /** a read failed or the relay handed the queue to another reader: what it carried for a request may be gone */
  const lostRead = (on: Link) => {
    if (!exposed) return;
    exposed = false;
    for (const request of Array.from(pending.values())) if (request.link === on) (request.lost ?? (() => {}))();
  };
  const poll = async (on: Link) => {
    if (on.polling) return;
    on.polling = true;
    const dial = () => {
      // a node that beats (x-link-beat) and then says nothing for two beats and a bit is on a dead connection (a network
      // switch leaves it silent, not closed): the read ends and the next one dials afresh
      const quiet = new AbortController();
      const used = route;
      // the limit is on the answer only: a read-ahead may wait behind a slow read, and the body's beats show it is alive
      const unanswered = setTimeout(() => quiet.abort(new Error("relay read did not answer")), READ_CONNECT_MS);
      const response = streamFetch(`${used}/to-app?wait=25&stream=1`, {
        headers: { Authorization: `Bearer ${token}` }, credentials: "omit", redirect: "error",
        signal: AbortSignal.any([on.abort.signal, quiet.signal]),
      });
      const dialedAt = Date.now();
      response.then((answer) => { if (answer.ok) { trips.push(Date.now() - dialedAt); if (trips.length > 8) trips.shift(); } }, () => {}).finally(() => clearTimeout(unanswered));
      return { quiet, used, response };
    };
    let ahead: ReturnType<typeof dial> | null = null;
    let tries = 0, failingSince: number | null = null;
    const failed = async (error: unknown, floor = 0) => {
      failingSince ??= now();
      if (tries === 0) void relocate();
      const wait = backoff(tries++, failingSince, floor);
      if (wait === null) throw error;
      await pause(wait, on.abort.signal);
    };
    try {
      while (!on.abort.signal.aborted) {
        const current = ahead ?? dial();
        ahead = null;
        let response: Response;
        try { response = await current.response; } catch (error) {
          if (on.abort.signal.aborted) break;
          // a read can reach the relay and take frames before its connection fails, with no answer seen here
          lostRead(on);
          await failed(error);
          continue;
        }
        if (response.status === 409) {
          if (follow(await response.text().catch(() => ""), current.used)) continue;
          throw refused(409);
        }
        if (!response.ok) {
          const after = retryAfter(response.status, response.headers, await response.text().catch(() => ""));
          if (after === null) throw refused(response.status);
          await failed(refused(response.status), after);
          continue;
        }
        noteRelayDate(response.headers.get("date"));
        on.reading = current.quiet;
        exposed = true;
        const due = [...reasks];
        reasks.clear();
        for (const reask of due) reask();
        const beatMs = Number(response.headers.get("x-link-beat")) * 1000;
        const openedAt = Date.now();
        let heardAt = openedAt, carried = false;
        // a relay that does not beat gets the read's own length and the usual answer wait
        const beat = beatMs > 0
          ? setInterval(() => { if (Date.now() - heardAt > beatMs * 2 + 3000) current.quiet.abort(new Error("relay read went silent")); }, Math.min(1000, beatMs))
          : setTimeout(() => current.quiet.abort(new Error("relay read went silent")), STREAM_WAIT_MS + READ_CONNECT_MS);
        // the next read reaches the relay before this one ends, so no frame waits a round trip between two reads; this
        // one is read to its end first, so frames keep their order
        const aheadTimer = setTimeout(() => { if (!on.abort.signal.aborted) ahead = dial(); }, aheadMs);
        let broke: unknown = null;
        try {
          await readFrameBatches(response, async (frames) => {
            heardAt = Date.now();
            if (frames.length) { carried = true; tries = 0; failingSince = null; }
            for (const sealed of frames) {
              let frame: RelayFrame | null;
              try { frame = await openFrame(key, channel, "to-app", sealed, guard); } catch { continue; }
              if (!frame) continue;
              // the server's link process started again (its replies say since when): what went through the one before
              // (a live stream) is gone
              if (frame.t === "head" && typeof frame.since === "number") {
                if (agentSince !== null && frame.since > agentSince) for (const [id, one] of pending) if (id !== frame.r && one.at < frame.since - 1000) one.fail(new Error("relay restarted"));
                agentSince = Math.max(agentSince ?? 0, frame.since);
              }
              const request = pending.get(frame.r);
              if (!request) continue;
              if (frame.t === "head") request.head(frame);
              else if (frame.t === "data") request.data(unbase64(frame.d ?? ""));
              else if (frame.t === "bytes" && frame.b) request.data(frame.b);
              else if (frame.t === "mark") request.mark?.(frame.n);
              else if (frame.t === "end") request.end(frame.n);
              else if (frame.t === "err") request.fail(new Error("relay request failed"));
              else if (frame.t === "ctl") request.ctl?.(frame);
            }
          });
        } catch (error) { broke = error; } finally { clearInterval(beat); clearTimeout(beat); clearTimeout(aheadTimer); }
        if (on.abort.signal.aborted) break;
        if (broke) {
          lostRead(on);
          await failed(broke);
          continue;
        }
        // the relay ends a read early only when another reader took the queue over; with no read-ahead of ours, that
        // was a read this phone gave up on, reaching the relay late, and what it took is lost
        if (!ahead && Date.now() - openedAt < STREAM_WAIT_MS - 2000) lostRead(on);
        if (!carried && Date.now() - openedAt < 1000 && !ahead) {
          // a read the relay ended at once, with nothing in it, is not one to dial again straight away
          await failed(new Error("relay read ended at once"));
        } else if (!carried) { tries = 0; failingSince = null; }
      }
    } catch (error) { if (!on.abort.signal.aborted) drop(on, error instanceof RelayGoneError ? error : undefined); }
    finally { on.polling = false; (ahead as ReturnType<typeof dial> | null)?.quiet.abort(); }
  };
  return {
    close,
    control(op, data, signal) {
      if (gone) return Promise.reject(new RelayGoneError());
      if (closed || signal?.aborted) return Promise.reject(signal?.reason ?? new Error("relay closed"));
      const r = randomId();
      const on = link ??= startLink();
      return new Promise<RelayFrame>((resolve, reject) => {
        const finish = (error: unknown, frame?: RelayFrame) => {
          clearTimeout(timer);
          pending.delete(r);
          settled();
          signal?.removeEventListener("abort", onAbort);
          if (frame) resolve(frame); else reject(error);
        };
        const onAbort = () => finish(signal?.reason ?? new Error("relay control aborted"));
        const timeout = () => finish(new Error("relay control timed out"));
        let timer = setTimeout(timeout, giveUpMs + headMs());
        const ignore = () => {};
        pending.set(r, { link: on, at: relayNow(), head: ignore, data: ignore, end: ignore, fail: (error) => finish(error), ctl: (frame) => finish(null, frame) });
        signal?.addEventListener("abort", onAbort, { once: true });
        void poll(on);
        void post(on, [{ t: "ctl", r, op, data }]).then(() => { clearTimeout(timer); if (pending.has(r)) timer = setTimeout(timeout, headMs()); }, (error) => finish(error));
      });
    },
    request(method, path, headers = {}, body, signal, onBodyProgress) {
      if (gone) return Promise.reject(new RelayGoneError());
      if (closed || signal?.aborted) return Promise.reject(signal?.reason ?? new Error("relay closed"));
      if (!path.startsWith("/") || path.startsWith("//")) return Promise.reject(new Error("invalid relay path"));
      const idempotent = (method === "GET" || method === "HEAD") && !body?.length;
      const plain = Object.fromEntries(new Headers(headers));
      return new Promise<Response>((resolve, reject) => {
        let controller: ReadableStreamDefaultController<Uint8Array>;
        let r = randomId(), on = link ??= startLink();
        let headed = false, finished = false, empty = false, got = 0, asked = 0;
        let timer: ReturnType<typeof setTimeout> | undefined, stream = false;
        const arm = (ms: number) => { clearTimeout(timer); timer = setTimeout(() => { void relocate(); cancel(new Error("relay request timed out")); }, ms); };
        const cleanup = () => { finished = true; clearTimeout(timer); reasks.delete(reask); pending.delete(r); settled(); signal?.removeEventListener("abort", onAbort); };
        const fail = (error: unknown) => { if (finished) return; cleanup(); controller.error(error); reject(error); };
        const cancel = (error: unknown) => { const was = r; fail(error); void post(on, [{ t: "cancel", r: was }]).catch(() => {}); };
        const onAbort = () => cancel(signal?.reason);
        const body$ = new ReadableStream<Uint8Array>({
          start(value) { controller = value; },
          cancel() { if (!finished) { const was = r; cleanup(); void post(on, [{ t: "cancel", r: was }]).catch(() => {}); } },
        }, { highWaterMark: 8 * 1024 * 1024, size: (chunk) => chunk.byteLength });
        /** the agent counts what it sent (marks, and `n` on the end; an older agent sends neither) */
        const counts = (n: unknown) => {
          if (!Number.isSafeInteger(n) || n === got) return true;
          cancel(new Error(LOST_REPLY));
          return false;
        };
        const entry = (): Pending => ({
          link: on,
          at: relayNow(),
          head(frame) {
            if (headed) return;
            try {
              empty = method === "HEAD" || [204, 205, 304].includes(frame.status ?? 0);
              const response = new Response(empty ? null : body$, { status: frame.status, headers: frame.headers });
              stream = /text\/event-stream/i.test(response.headers.get("content-type") ?? "");
              headed = true;
              clearTimeout(timer);
              resolve(response);
            } catch (error) { fail(error); }
          },
          data(bytes) {
            if (!headed) { fail(new Error("relay body before headers")); return; }
            got += bytes.length;
            if (empty) return;
            if ((controller.desiredSize ?? 0) < bytes.length) { cancel(new Error("relay response too large")); return; }
            controller.enqueue(bytes);
          },
          mark(n) { if (headed) counts(n); },
          end(n) {
            if (!headed) { fail(new Error("relay ended before headers")); return; }
            // the agent counts what it sent: a reply that lost bytes on the way fails, never ends short
            if (!counts(n)) return;
            cleanup();
            controller.close();
          },
          fail,
          lost() {
            if (finished) return;
            // nothing came back yet and asking again changes nothing: asked again under a new id once a read is answered
            if (!headed && idempotent && asked < RELAY_ASK_AGAIN) { reasks.add(reask); return; }
            cancel(stream ? new StreamMovedError() : new Error("relay closed"));
          },
        });
        const send = async (mine: string) => {
          await post(on, [{ t: "req", r: mine, method, path, headers: plain, end: !body?.length }]);
          if (r === mine && !headed && !finished) arm(headMs());
          if (body?.length) {
            onBodyProgress?.(0, body.length);
            for (let at = 0; at < body.length && pending.has(mine); at += 128 * 1024) {
              await post(on, [{ t: "body", r: mine, d: base64url(body.subarray(at, at + 128 * 1024)), end: at + 128 * 1024 >= body.length }]);
              onBodyProgress?.(Math.min(body.length, at + 128 * 1024), body.length);
              if (!pending.has(mine)) break;
              // a long body still moving is not a stalled request: the wait for an answer counts from its last chunk
              if (!headed) arm(headMs());
            }
          }
        };
        function reask() {
          if (finished || headed) return;
          asked += 1;
          const was = r;
          pending.delete(was);
          void post(on, [{ t: "cancel", r: was }]).catch(() => {});
          begin();
        }
        const begin = () => {
          r = randomId();
          on = link ??= startLink();
          pending.set(r, entry());
          // until the request reaches the relay its posts' own retries bound the wait
          arm(giveUpMs + headMs());
          void poll(on);
          const mine = r;
          void send(mine).catch((error) => { if (r === mine) fail(error); });
        };
        signal?.addEventListener("abort", onAbort, { once: true });
        begin();
      });
    },
  };
}
