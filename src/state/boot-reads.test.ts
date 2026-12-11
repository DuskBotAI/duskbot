import { afterEach, describe, expect, it, vi } from "vitest";
import { LAST_CONVERSATION_KEY } from "@/lib/last-conversation";
import { BOOT_READ_MS, dropBootReads, ENVIRONMENT_PATH, SESSION_PATH, startBootReads, takeBootRead, takeBootReply } from "./boot-reads";
import { ROUTINE_RUNS_WINDOW_MS } from "./routine-runs";

afterEach(() => { vi.unstubAllGlobals(); dropBootReads(); });

describe("the reads a page starts as it loads", () => {
  it("asks for the session, the server's id and one boot read for the last open chat, each handed out once", () => {
    const stored = new Map([[LAST_CONVERSATION_KEY, "bot-7"]]);
    vi.stubGlobal("localStorage", { getItem: (key: string) => stored.get(key) ?? null });
    const fetchImpl = vi.fn(async (_path: string, _init?: RequestInit) => new Response("{}"));
    const now = ROUTINE_RUNS_WINDOW_MS + 1_000;
    startBootReads(fetchImpl as unknown as typeof fetch, now);
    expect(fetchImpl.mock.calls.map(([path]) => path)).toEqual([SESSION_PATH, ENVIRONMENT_PATH, "/api/boot?messages=200&selected=bot-7&since=1000"]);
    expect(takeBootReply("another", now)).toBeUndefined();
    expect(takeBootReply("bot-7", now)).toMatchObject({ since: 1_000 });
    expect(takeBootReply("bot-7", now)).toBeUndefined();
    expect(takeBootRead(ENVIRONMENT_PATH, now)).toBeDefined();
    expect(takeBootRead(ENVIRONMENT_PATH, now)).toBeUndefined();
  });

  it("drops them all when the page turns out to talk to another place", () => {
    startBootReads(vi.fn(async () => new Response("{}")) as unknown as typeof fetch, 1_000);
    dropBootReads();
    expect(takeBootRead(SESSION_PATH, 1_000)).toBeUndefined();
    expect(takeBootReply("", 1_000)).toBeUndefined();
  });

  it("drops a read nobody took soon, so a late reader asks the server again", () => {
    startBootReads(vi.fn(async () => new Response("{}")) as unknown as typeof fetch, 1_000);
    expect(takeBootRead(SESSION_PATH, 1_000 + 16_000)).toBeUndefined();
  });

  it("gives up on a read that never answers, so the page reads again and says so instead of loading for good", async () => {
    vi.useFakeTimers();
    try {
      const hung = vi.fn((_path: string, init?: RequestInit) => new Promise<Response>((_done, fail) => {
        init?.signal?.addEventListener("abort", () => fail(init.signal!.reason));
      }));
      startBootReads(hung as unknown as typeof fetch, 1_000);
      const chat = takeBootReply("", 1_000)!.response;
      takeBootRead(SESSION_PATH, 1_000)?.catch(() => {});
      const settled = chat.then(() => "answered", () => "gave up");
      await vi.advanceTimersByTimeAsync(BOOT_READ_MS + 1);
      expect(await settled).toBe("gave up");
    } finally { vi.useRealTimers(); }
  });
});
