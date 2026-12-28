import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MicError } from "../voice-input/mic-capture";
import { callReplyOwner } from "../spoken-reply-stream";
import { VoiceCallSession, type CallActions, type CallIo } from "./session";
import type { CallPlayer, SystemVoice } from "./player";
import { voiceVocabulary, type VocabTerm } from "../voice-input/vocabulary";

const QUIET = 0.0005;
const VOICE = 0.05;

function harness(opts: { vocabulary?: VocabTerm[]; heard?: string[]; micError?: MicError; model?: "ready" | "downloading"; listener?: boolean; language?: string; serverHears?: boolean; accountVoice?: boolean; accountService?: boolean; transcribeFails?: boolean; runtimeGone?: boolean; oneMic?: boolean } = {}) {
  const owners: string[] = [];
  let clock = 0;
  let feed: ((frame: Float32Array) => void) | null = null;
  const heard = [...(opts.heard ?? ["what's on my calendar"])];
  const requests: string[] = [];
  const chimes: string[] = [];
  const mic = { setMuted: vi.fn(), close: vi.fn(() => { owners.push("page off"); }) };
  const player = {
    speaking: false,
    systemSpeaking: false,
    begin: vi.fn(() => { player.speaking = true; return { push: vi.fn(), end: vi.fn(async () => {}), prepare: vi.fn(async (t: string) => [t]), identify: vi.fn(), cancel: vi.fn(), fail: vi.fn() }; }),
    say: vi.fn(async () => {}),
    stop: vi.fn(() => { player.speaking = false; }),
    duck: vi.fn(),
    level: () => 0,
    close: vi.fn(),
  };
  let downloads = opts.model === "downloading" ? 3 : 0;
  let system: SystemVoice | null = null;
  let said: ((text: string) => void) | null = null;
  let words: ((text: string) => void) | undefined;
  let listenerFailed: ((reason?: string, service?: string) => void) | undefined;
  const languages: { voice?: string; listener?: string } = {};
  let render: ((text: string, signal: AbortSignal) => Promise<ArrayBuffer>) | null = null;
  let idle: (() => void) | null = null;
  const listener = { active: false, failed: false, start: vi.fn(() => { listener.active = true; owners.push("recognizer"); }), stop: vi.fn(async () => { listener.active = false; await Promise.resolve(); owners.push("recognizer off"); }) };
  const fetchImpl = vi.fn(async (url: string, init?: RequestInit) => {
    requests.push(`${init?.method ?? "GET"} ${url}`);
    if (url === "/api/voice/local") {
      const model = downloads > 0 ? { phase: "downloading", received: 50, total: 100, hear: false, speak: false } : { phase: "ready", hear: true, speak: true };
      if (downloads > 0) downloads -= 1;
      return Response.json({ available: !opts.runtimeGone || requests.filter((line) => line === "GET /api/voice/local").length < 2, model });
    }
    if (url === "/api/voice/local/prepare") return Response.json({ model: { phase: "ready" } }, { status: 202 });
    if (url === "/api/voice/local/transcribe?partial=1") return Response.json({ text: heard[0] ?? "" });
    if (url === "/api/voice/local/transcribe") return opts.transcribeFails ? Response.json({ error: "x" }, { status: 500 }) : Response.json({ text: heard.shift() ?? "" });
    if (url.startsWith("/api/tts/transcribe")) return Response.json({ text: heard.shift() ?? "" });
    if (url === "/api/tts/speak") return new Response(new ArrayBuffer(8));
    if (url === "/api/voice/local/speak") return new Response(new ArrayBuffer(8));
    if (url === "/api/tts/prepare") return Response.json({ utterances: [JSON.parse(String(init?.body)).text] });
    return new Response("{}", { status: 404 });
  });
  const io: Partial<CallIo> = {
    fetch: fetchImpl as unknown as typeof fetch,
    openMic: async (onFrame) => {
      if (opts.micError) throw opts.micError;
      feed = onFrame;
      owners.push("page");
      return mic;
    },
    player: (renderClip, _prepare, events, voice) => {
      system = voice;
      render = renderClip;
      idle = events?.onIdle ?? null;
      return player as unknown as CallPlayer;
    },
    now: () => clock,
    pollMs: 400,
    oneMic: () => opts.oneMic === true,
    chime: async (kind) => { chimes.push(kind); },
    systemVoice: (_speed, language) => {
      languages.voice = language;
      return { use: () => true, speak: async () => { owners.push("voice"); } };
    },
    systemListener: (onSaid, language, _vocabulary, onFailed, _onLevel, onWords) => {
      words = onWords;
      languages.listener = language;
      listenerFailed = onFailed;
      if (!opts.listener) return null;
      said = onSaid;
      return listener;
    },
  };
  const actions: CallActions & { sent: Array<[string, string]>; decided: Array<[string, boolean]>; answered: Array<[string, string]>; finished: Array<[string, number]> } = {
    sent: [], decided: [], answered: [], finished: [],
    send(text, callId) { this.sent.push([text, callId]); },
    decide(requestId, allow) { this.decided.push([requestId, allow]); },
    answer(messageId, text) { this.answered.push([messageId, text]); },
    ended(callId, seconds) { this.finished.push([callId, seconds]); },
  };
  const session = new VoiceCallSession({ id: "bot-1", threadId: "thread-1" }, actions, { voice: "af_heart", speed: 1, io, language: opts.language, serverHears: opts.serverHears, accountVoice: opts.accountVoice, accountService: opts.accountService, vocabulary: opts.vocabulary });
  const frames = async (amplitude: number, count: number) => {
    for (let i = 0; i < count; i += 1) {
      clock += 32;
      feed?.(new Float32Array(512).fill(amplitude));
      await vi.advanceTimersByTimeAsync(32);
    }
  };
  const settle = async () => {
    for (let i = 0; i < 10; i += 1) await vi.advanceTimersByTimeAsync(0);
  };
  return { owners, session, actions, player, mic, frames, settle, requests, chimes, listener, languages, render: (text: string) => render!(text, new AbortController().signal), playerIdle: () => idle?.(), systemVoice: () => system, saySystem: (text: string) => said?.(text), hearWords: (text: string) => words?.(text), failListener: (reason?: string, service?: string) => { listener.failed = true; listener.active = false; listenerFailed?.(reason, service); }, advance: async (ms: number) => { clock += ms; await vi.advanceTimersByTimeAsync(ms); } };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("VoiceCallSession", () => {
  it("sends what the person said once they stop, marked as said on this call", async () => {
    const { session, actions, frames, settle } = harness();
    await session.start();
    expect(session.state.phase).toBe("listening");
    expect(callReplyOwner("thread-1")).toEqual({ botId: "bot-1" });
    await frames(QUIET, 15);
    await frames(VOICE, 25);
    expect(session.state.phase).toBe("hearing");
    await frames(QUIET, 40);
    await settle();
    expect(actions.sent).toEqual([["what's on my calendar", session.callId]]);
    expect(session.state.phase).toBe("thinking");
    expect(session.timings).toHaveLength(1);
    expect(session.timings[0]!.endpoint).toBeGreaterThanOrEqual(540);
    session.close();
    session.close();
    expect(callReplyOwner("thread-1")).toBeNull();
    expect(actions.finished).toEqual([[session.callId, 3]]);
  });

  it("does not report a call on which nothing was said", async () => {
    const { session, actions, frames } = harness();
    await session.start();
    await frames(QUIET, 40);
    session.close();
    expect(actions.finished).toEqual([]);
  });

  it("sends nothing for a click or for words it could not make out", async () => {
    const { session, actions, frames, settle } = harness({ heard: [""] });
    await session.start();
    await frames(QUIET, 15);
    await frames(VOICE, 1);
    await frames(QUIET, 40);
    await frames(VOICE, 20);
    await frames(QUIET, 40);
    await settle();
    expect(actions.sent).toEqual([]);
    expect(session.state.phase).toBe("listening");
  });

  it("waits after a trailing 'and', then sends both halves as one line", async () => {
    const { session, actions, frames, settle } = harness({ heard: ["book a table for two and", "make it eight pm"] });
    await session.start();
    await frames(QUIET, 15);
    await frames(VOICE, 20);
    await frames(QUIET, 22);
    await settle();
    expect(actions.sent).toEqual([]);
    await frames(VOICE, 20);
    await frames(QUIET, 40);
    await settle();
    expect(actions.sent.map(([text]) => text)).toEqual(["book a table for two and make it eight pm"]);
  });

  it("sends a trailing 'and' on its own once the pause runs out", async () => {
    const { session, actions, frames, settle, advance } = harness({ heard: ["so um"] });
    await session.start();
    await frames(QUIET, 15);
    await frames(VOICE, 20);
    await frames(QUIET, 22);
    await settle();
    await advance(1_000);
    expect(actions.sent).toEqual([]);
    await advance(600);
    expect(actions.sent.map(([text]) => text)).toEqual(["so um"]);
  });

  it("sends a question as soon as the person stops", async () => {
    const { session, actions, frames, settle } = harness({ heard: ["What's on my calendar tomorrow?"] });
    await session.start();
    await frames(QUIET, 15);
    await frames(VOICE, 25);
    await frames(QUIET, 22);
    await settle();
    expect(actions.sent.map(([text]) => text)).toEqual(["What's on my calendar tomorrow?"]);
    expect(session.timings[0]!.sent).toBeLessThan(700);
  });

  it("sends a finished sentence after a short beat, and a breath before then still joins it", async () => {
    const { session, actions, frames, settle } = harness({ heard: ["Book a table for two.", "Make it eight pm."] });
    await session.start();
    await frames(QUIET, 15);
    await frames(VOICE, 25);
    await frames(QUIET, 24);
    await settle();
    expect(actions.sent).toEqual([]);
    await frames(VOICE, 25);
    await frames(QUIET, 40);
    await settle();
    expect(actions.sent.map(([text]) => text)).toEqual(["Book a table for two. Make it eight pm."]);
    expect(session.timings[0]!.sent).toBeGreaterThanOrEqual(800);
    expect(session.timings[0]!.sent).toBeLessThan(1_000);
  });

  it("waits out a pause for breath mid-sentence and sends the whole sentence once", async () => {
    const { session, actions, frames, settle } = harness({ language: "pt-BR", serverHears: true, heard: ["eu queria marcar uma reunião", "amanhã às três da tarde"] });
    await session.start();
    await frames(QUIET, 15);
    await frames(VOICE, 30);
    await frames(QUIET, 26);
    await settle();
    expect(actions.sent).toEqual([]);
    expect(session.state.heard).toBe("eu queria marcar uma reunião");
    await frames(VOICE, 30);
    await frames(QUIET, 40);
    await settle();
    expect(actions.sent.map(([text]) => text)).toEqual(["eu queria marcar uma reunião amanhã às três da tarde"]);
  });

  it("joins the computer's recognizer's pieces into one line while the person is still talking", async () => {
    const { session, actions, saySystem, settle, advance } = harness({ language: "pt-BR", listener: true });
    await session.start();
    saySystem("eu queria saber");
    await advance(400);
    saySystem("se vai chover amanhã");
    await settle();
    expect(actions.sent).toEqual([]);
    expect(session.state.heard).toBe("eu queria saber se vai chover amanhã");
    await advance(1_200);
    expect(actions.sent.map(([text]) => text)).toEqual(["eu queria saber se vai chover amanhã"]);
  });

  it("still sends a held line when a noise after it turns out to have no words", async () => {
    const { session, actions, frames, settle, advance } = harness({ heard: ["book a table for two and", ""] });
    await session.start();
    await frames(QUIET, 15);
    await frames(VOICE, 20);
    await frames(QUIET, 22);
    await frames(VOICE, 10);
    await frames(QUIET, 22);
    await settle();
    await advance(2_400);
    expect(actions.sent.map(([text]) => text)).toEqual(["book a table for two and"]);
  });

  it("cuts the bot off when the person keeps talking over it", async () => {
    const { session, player, frames } = harness();
    await session.start();
    await frames(QUIET, 15);
    player.speaking = true;
    await frames(VOICE, 7);
    expect(player.duck).toHaveBeenCalledWith(true);
    expect(player.stop).not.toHaveBeenCalled();
    await frames(VOICE, 10);
    expect(player.stop).toHaveBeenCalled();
    expect(session.state.phase).toBe("hearing");
  });

  it("holds a reply that lands while the person is still talking until they finish, instead of talking over them", async () => {
    const { session, player, actions, frames, settle } = harness({ heard: ["What's on my calendar?", "And Friday?"] });
    await session.start();
    await frames(QUIET, 15);
    await frames(VOICE, 25);
    await frames(QUIET, 22);
    await settle();
    expect(actions.sent).toHaveLength(1);
    await frames(VOICE, 5);
    expect(player.begin).not.toHaveBeenCalled();
    (session as unknown as { replyStream(): unknown }).replyStream();
    const gate = (player.begin.mock.calls.at(-1) as unknown as [(text: string, index: number) => Promise<void>])[0];
    player.speaking = true;
    let played = false;
    void gate("You have two meetings.", 0).then(() => { played = true; });
    await frames(VOICE, 20);
    await settle();
    expect(player.stop).not.toHaveBeenCalled();
    expect(played).toBe(false);
    await frames(QUIET, 40);
    await settle();
    expect(actions.sent.map(([text]) => text)).toEqual(["What's on my calendar?", "And Friday?"]);
    expect(played).toBe(true);
  });

  it("mends the names it hears against the person's bots and the products they use", async () => {
    const { session, actions, frames, settle } = harness({ heard: ["Ask juno to check the Duskbot logs?"], vocabulary: voiceVocabulary({ bots: [{ name: "Juno" }] }) });
    await session.start();
    await frames(QUIET, 15);
    await frames(VOICE, 25);
    await frames(QUIET, 22);
    await settle();
    expect(actions.sent.map(([text]) => text)).toEqual(["Ask Juno to check the dusk bot logs?"]);
  });

  it("only dips the bot for a short noise, then lets it finish", async () => {
    const { session, player, actions, frames, settle, requests } = harness();
    await session.start();
    await frames(QUIET, 15);
    player.speaking = true;
    await frames(VOICE, 7);
    await frames(QUIET, 4);
    expect(player.duck).toHaveBeenLastCalledWith(true);
    await frames(QUIET, 22);
    await settle();
    expect(player.duck).toHaveBeenLastCalledWith(false);
    expect(player.stop).not.toHaveBeenCalled();
    expect(actions.sent).toEqual([]);
    expect(requests.filter((r) => r.includes("/transcribe"))).toEqual([]);
  });

  it("reads out an approval and takes a spoken yes as the answer", async () => {
    const { session, player, actions, frames, settle } = harness({ heard: ["yes go ahead"] });
    await session.start();
    session.update({ busy: true, approval: { requestId: "req-1", prompt: "Can Scout run a command?" }, question: null, step: null });
    expect(player.say).toHaveBeenCalledWith("Can Scout run a command?");
    await frames(QUIET, 15);
    await frames(VOICE, 20);
    await frames(QUIET, 40);
    await settle();
    expect(actions.decided).toEqual([["req-1", true]]);
    expect(actions.sent).toEqual([]);
  });

  it("reads a step the bot starts, but not one from before the call", async () => {
    const { session, player } = harness();
    session.skipSteps(["old"]);
    await session.start();
    session.update({ busy: true, approval: null, question: null, step: { id: "old", tool: "WebSearch" } });
    expect(player.say).not.toHaveBeenCalled();
    session.update({ busy: true, approval: null, question: null, step: { id: "new", tool: "mcp__composio__COMPOSIO_SEARCH_TOOLS" } });
    expect(player.say).toHaveBeenCalledWith("One sec, I'm checking");
  });

  it("speaks human lines while a bot works, six seconds apart and never the same twice in a row", async () => {
    const { session, player, advance } = harness();
    await session.start();
    const step = (id: string, tool: string) => session.update({ busy: true, approval: null, question: null, step: { id, tool } });
    step("s1", "Bash");
    step("s2", "Read");
    await advance(6_500);
    step("s3", "mcp__composio__COMPOSIO_SEARCH_TOOLS");
    await advance(6_500);
    step("s4", "WebSearch");
    await advance(6_500);
    step("s5", "WebSearch");
    await advance(6_500);
    step("s6", "mcp__agents__ask_bot");
    const said = player.say.mock.calls.map((call) => (call as unknown[])[0]);
    expect(said).toEqual(["One sec, I'm checking", "Still checking, hang on", "Checking online, one sec", "One sec, I'm checking", "Checking with the team"]);
    for (let i = 1; i < said.length; i += 1) expect(said[i]).not.toBe(said[i - 1]);
    expect(said.join(" ")).not.toMatch(/running|COMPOSIO|mcp|Bash/i);
  });

  it("says each step plainly in Detailed, and nothing in Off", async () => {
    const detailed = harness();
    await detailed.session.start();
    detailed.session.update({ busy: true, approval: null, question: null, step: { id: "a", tool: "mcp__composio__COMPOSIO_SEARCH_TOOLS" }, progress: "detailed" });
    await detailed.advance(6_500);
    detailed.session.update({ busy: true, approval: null, question: null, step: { id: "b", tool: "Read" }, progress: "detailed" });
    expect(detailed.player.say.mock.calls.map((call) => (call as unknown[])[0])).toEqual(["Working on it", "reading a file"]);

    const off = harness();
    await off.session.start();
    off.session.update({ busy: true, approval: null, question: null, step: { id: "a", tool: "Bash" }, progress: "off" });
    expect(off.player.say).not.toHaveBeenCalled();
  });

  it("hears nothing while muted", async () => {
    const { session, mic, actions, frames, settle } = harness();
    await session.start();
    await frames(QUIET, 15);
    session.setMuted(true);
    expect(mic.setMuted).toHaveBeenCalledWith(true);
    await frames(VOICE, 20);
    await frames(QUIET, 40);
    await settle();
    expect(actions.sent).toEqual([]);
    expect(session.state.muted).toBe(true);
  });

  it("says when the microphone is blocked", async () => {
    const { session } = harness({ micError: new MicError("microphone-blocked") });
    await session.start();
    expect(session.state).toMatchObject({ phase: "error", error: { kind: "microphone-blocked" } });
  });

  it("starts at once while the voice downloads, leaning on the computer's own, and takes the built-in one as it lands", async () => {
    const { session, actions, listener, systemVoice, saySystem, settle, advance } = harness({ model: "downloading", listener: true });
    await session.start();
    expect(session.state.phase).toBe("listening");
    expect(listener.start).toHaveBeenCalled();
    expect(systemVoice()?.use()).toBe(true);
    saySystem("hello there");
    await settle();
    expect(actions.sent).toEqual([]);
    await advance(1_200);
    expect(actions.sent.map(([text]) => text)).toEqual(["hello there"]);
    expect(session.state.heard).toBe("");
    await vi.advanceTimersByTimeAsync(1_600);
    expect(systemVoice()?.use()).toBe(false);
    expect(listener.stop).toHaveBeenCalled();
    expect(listener.active).toBe(false);
  });

  it("hands the call back to Take turns where the built-in voice cannot run", async () => {
    const { session, requests } = harness();
    requests.length = 0;
    const blocked = new VoiceCallSession({ id: "b", threadId: "t" }, { send() {}, decide() {}, answer() {}, ended() {} }, {
      voice: "af_heart", speed: 1,
      io: { fetch: (async () => Response.json({ available: false, model: { phase: "missing" } })) as unknown as typeof fetch, openMic: async () => ({ setMuted() {}, close() {} }), systemVoice: () => null, systemListener: () => null, now: () => 0, pollMs: 400, chime: async () => {} },
    });
    await blocked.start();
    await vi.advanceTimersByTimeAsync(0);
    expect(blocked.state).toMatchObject({ phase: "error", error: { kind: "unsupported" } });
    session.close();
  });

  it("clears the live caption when a line is sent, and starts the next one from its own first words", async () => {
    const { session, frames, settle } = harness({ heard: ["right so the plan works", "what about friday"] });
    const shown: string[] = [];
    session.subscribe(() => {
      if (shown.at(-1) !== session.state.heard) shown.push(session.state.heard);
    });
    await session.start();
    await frames(QUIET, 15);
    await frames(VOICE, 30);
    expect(session.state.heard).toBe("right so the plan works");
    await frames(QUIET, 40);
    await settle();
    expect(session.state.heard).toBe("");
    await frames(VOICE, 2);
    await frames(VOICE, 2);
    expect(session.state.phase).toBe("hearing");
    expect(["", "what about friday"]).toContain(session.state.heard);
    await frames(VOICE, 26);
    expect(session.state.heard).toBe("what about friday");
    expect(shown).not.toContain("right so the plan works what about friday");
    session.setMuted(true);
    expect(session.state.heard).toBe("");
  });

  it("chimes once when the call connects and once when it ends, and never for a call that did not connect", async () => {
    const { session, chimes } = harness();
    await session.start();
    expect(chimes).toEqual(["start"]);
    session.endChime();
    session.close();
    expect(chimes).toEqual(["start", "end"]);
    const failed = harness({ micError: new MicError("microphone-blocked") });
    await failed.session.start();
    failed.session.close();
    expect(failed.chimes).toEqual([]);
  });
  describe("in a language the built-in voice does not know", () => {
    it("hears Russian with the key that can listen, in Russian, never with the English-only built-in hearer", async () => {
      const { session, actions, frames, settle, requests } = harness({ language: "ru", serverHears: true, heard: ["какая погода завтра"] });
      await session.start();
      await frames(QUIET, 15);
      await frames(VOICE, 25);
      await frames(QUIET, 40);
      await settle();
      expect(actions.sent.map(([text]) => text)).toEqual(["какая погода завтра"]);
      expect(requests).toContain("POST /api/tts/transcribe?language=ru");
      expect(requests.some((line) => line.includes("/api/voice/local/transcribe"))).toBe(false);
    });

    it("keeps hearing with the computer's recognizer in Russian once the built-in voice has arrived", async () => {
      const { session, actions, listener, languages, saySystem, frames, advance, requests } = harness({ language: "ru", listener: true, heard: ["meaningless english"] });
      await session.start();
      await vi.advanceTimersByTimeAsync(1_600);
      expect(languages.listener).toBe("ru");
      expect(listener.active).toBe(true);
      await frames(QUIET, 15);
      await frames(VOICE, 25);
      await frames(QUIET, 40);
      saySystem("привет");
      await advance(1_200);
      expect(actions.sent.map(([text]) => text)).toEqual(["привет"]);
      expect(requests.some((line) => line.includes("/api/voice/local/transcribe"))).toBe(false);
    });

    it("keeps the computer's recognizer running while a reply waits for the person to finish", async () => {
      const { session, actions, listener, player, playerIdle, saySystem, frames, settle, advance } = harness({ language: "ru", listener: true });
      await session.start();
      await advance(1_600);
      await frames(QUIET, 15);
      await frames(VOICE, 8);
      (session as unknown as { replyStream(): unknown }).replyStream();
      const gate = (player.begin.mock.calls.at(-1) as unknown as [(text: string, index: number) => Promise<void>])[0];
      let played = false;
      void gate("Ответ.", 0).then(() => { played = true; });
      await settle();
      expect(played).toBe(false);
      expect(listener.active).toBe(true);
      saySystem("мой вопрос");
      await advance(1_200);
      expect(actions.sent.map(([text]) => text)).toEqual(["мой вопрос"]);
      expect(played).toBe(true);
      expect(listener.active).toBe(false);
      player.speaking = false;
      playerIdle();
      expect(listener.active).toBe(true);
    });

    it("speaks Russian with the computer's Russian voice, not the English built-in one", async () => {
      const { session, languages, systemVoice, requests } = harness({ language: "ru" });
      await session.start();
      await vi.advanceTimersByTimeAsync(1_600);
      expect(languages.voice).toBe("ru");
      expect(systemVoice()?.use()).toBe(true);
      session.close();
      expect(requests.some((line) => line.includes("/api/voice/local/speak"))).toBe(false);
    });

    it("speaks with the voice set up in Settings when there is one, since it knows more languages", async () => {
      const { session, systemVoice, render, requests } = harness({ language: "ru", accountVoice: true });
      await session.start();
      await vi.advanceTimersByTimeAsync(1_600);
      expect(systemVoice()?.use()).toBe(false);
      await render("привет");
      expect(requests).toContain("POST /api/tts/speak");
      expect(requests).not.toContain("POST /api/voice/local/speak");
    });

    it("speaks with the voice service set up in Settings while the built-in voice downloads, for the whole call", async () => {
      const { session, systemVoice, render, requests } = harness({ model: "downloading", accountVoice: true, accountService: true });
      await session.start();
      await vi.advanceTimersByTimeAsync(0);
      expect(systemVoice()?.use()).toBe(false);
      await render("hi there");
      expect(requests).toContain("POST /api/tts/speak");
      await vi.advanceTimersByTimeAsync(1_600);
      requests.length = 0;
      await render("still me");
      expect(requests).toEqual(["POST /api/tts/speak"]);
      session.close();
    });

    it("leans on the computer's own voice while the built-in one downloads when Settings has no voice service", async () => {
      const { session, systemVoice } = harness({ model: "downloading", accountVoice: true });
      await session.start();
      await vi.advanceTimersByTimeAsync(0);
      expect(systemVoice()?.use()).toBe(true);
      session.close();
    });

    it("an English call still hears and speaks with the built-in voice", async () => {
      const { session, actions, frames, settle, requests, systemVoice } = harness({ language: "en-GB", serverHears: true });
      await session.start();
      await vi.advanceTimersByTimeAsync(1_600);
      expect(systemVoice()?.use()).toBe(false);
      await frames(QUIET, 15);
      await frames(VOICE, 25);
      await frames(QUIET, 40);
      await settle();
      expect(actions.sent).toHaveLength(1);
      expect(requests).toContain("POST /api/voice/local/transcribe");
      expect(requests.some((line) => line.startsWith("POST /api/tts/transcribe"))).toBe(false);
    });
  });

  describe("a call that can no longer hear says so", () => {
    it("hands over to Take turns once the built-in voice stops running here mid-call", async () => {
      const { session, actions, frames, settle } = harness({ transcribeFails: true, runtimeGone: true });
      await session.start();
      await frames(QUIET, 15);
      await frames(VOICE, 25);
      await frames(QUIET, 40);
      await settle();
      expect(actions.sent).toEqual([]);
      expect(session.state.phase).toBe("error");
      expect(session.state.error?.kind).toBe("unsupported");
    });

    it("keeps listening after one failed turn while the built-in voice still runs", async () => {
      const { session, frames, settle } = harness({ transcribeFails: true });
      await session.start();
      await frames(QUIET, 15);
      await frames(VOICE, 25);
      await frames(QUIET, 40);
      await settle();
      expect(session.state.phase).toBe("listening");
    });

    it("shows a microphone problem when the computer's recognizer, the call's only hearer, refuses", async () => {
      const blocked = harness({ language: "ru", listener: true });
      await blocked.session.start();
      await blocked.settle();
      blocked.failListener("mic-denied");
      expect(blocked.session.state.error?.kind).toBe("microphone-blocked");

      const failed = harness({ language: "ru", listener: true });
      await failed.session.start();
      await failed.settle();
      failed.failListener("recognizer-unavailable");
      expect(failed.session.state.phase).toBe("error");
      expect(failed.session.state.error?.kind).toBe("microphone-failed");
    });

    it("names the speech service, not the microphone, when the service was the call's only hearer and failed", async () => {
      const { session, settle, failListener } = harness({ language: "ru", listener: true });
      await session.start();
      await settle();
      failListener("service-bad-key", "ElevenLabs");
      expect(session.state.phase).toBe("error");
      expect(session.state.error).toEqual({ kind: "service-failed", service: "ElevenLabs" });
    });

    it("waits for the built-in hearer when only the stand-in recognizer refuses", async () => {
      const { session, settle, failListener } = harness({ model: "downloading", listener: true });
      await session.start();
      await settle();
      failListener("recognizer-unavailable");
      expect(session.state.phase).toBe("listening");
    });
  });

  describe("on a phone, where one listener has the microphone at a time", () => {
    it("opens the page's microphone alone once the built-in hearer is ready", async () => {
      const { session, owners, settle } = harness({ oneMic: true, listener: true });
      await session.start();
      await settle();
      expect(session.state.phase).toBe("listening");
      expect(owners).toEqual(["page"]);
      session.close();
    });

    it("leaves it to the phone's recognizer while the voice downloads, then hands it over", async () => {
      const { session, owners, saySystem, actions, advance } = harness({ oneMic: true, listener: true, model: "downloading" });
      await session.start();
      expect(owners).toEqual(["recognizer"]);
      saySystem("what's on today?");
      await advance(1_000);
      expect(actions.sent.map(([text]) => text)).toEqual(["what's on today?"]);
      await advance(1_500);
      expect(owners).toEqual(["recognizer", "recognizer off", "page"]);
      session.close();
    });

    it("never opens the page's microphone in a language only the recognizer hears", async () => {
      const { session, owners, advance } = harness({ oneMic: true, listener: true, language: "ru-RU" });
      await session.start();
      await advance(3_000);
      expect(owners).toEqual(["recognizer"]);
      session.close();
    });

    it("closes the page's microphone before the phone's own voice speaks", async () => {
      const { session, owners, systemVoice } = harness({ oneMic: true });
      await session.start();
      await systemVoice()!.speak("hello", new AbortController().signal);
      expect(owners).toEqual(["page", "page off", "voice"]);
      session.close();
    });

    it("says the microphone is off when the phone refused it, even while the voice downloads", async () => {
      const { session, failListener, settle } = harness({ oneMic: true, listener: true, model: "downloading", micError: new MicError("microphone-blocked") });
      await session.start();
      expect(session.state.phase).toBe("listening");
      failListener("microphone-blocked");
      await settle();
      expect(session.state).toMatchObject({ phase: "error", error: { kind: "microphone-blocked" } });
      session.close();
    });

    it("still hears when only speech recognition was refused, once the voice has arrived", async () => {
      const { session, actions, failListener, frames, advance } = harness({ oneMic: true, listener: true, model: "downloading" });
      await session.start();
      failListener("microphone-blocked");
      await advance(2_000);
      await frames(QUIET, 15);
      await frames(VOICE, 25);
      await frames(QUIET, 80);
      expect(actions.sent.map(([text]) => text)).toEqual(["what's on my calendar"]);
      session.close();
    });

    it("keeps the recognizer until the sentence being said is finished, and joins it to what came before", async () => {
      const { session, owners, hearWords, saySystem, actions, advance } = harness({ oneMic: true, listener: true, model: "downloading" });
      await session.start();
      saySystem("I want to go to");
      await advance(300);
      hearWords("the station");
      expect(session.state.heard).toBe("I want to go to the station");
      await advance(5_000);
      expect(actions.sent).toEqual([]);
      expect(owners).toEqual(["recognizer"]);
      saySystem("the station today.");
      await advance(3_000);
      expect(actions.sent.map(([text]) => text)).toEqual(["I want to go to the station today."]);
      expect(owners).toEqual(["recognizer", "recognizer off", "page"]);
      session.close();
    });

    it("uses the page's microphone where the phone has no working recognizer", async () => {
      const { session, owners, failListener, settle } = harness({ oneMic: true, listener: true, model: "downloading" });
      await session.start();
      failListener("recognizer-unavailable");
      await settle();
      expect(owners).toEqual(["recognizer", "page"]);
      session.close();
    });
  });
});
