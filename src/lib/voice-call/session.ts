import { NO, YES } from "../../../shared/call-consent";
import { DEFAULT_SPOKEN_PROGRESS, spokenProgressLine, type ProgressLineKey, type SpokenProgress } from "../../../shared/spoken-progress";
import { t } from "../i18n";
import { claimCallReplies } from "../spoken-reply-stream";
import type { SpeechStream } from "../tts";
import { phoneVoice } from "../voice-input/device";
import { MicError } from "../voice-input/mic-capture";
import { deviceKnownWord, mendTranscript, vocabularyHints, type VocabTerm } from "../voice-input/vocabulary";
import { CAPTURE_RATE, FRAME_MS, FrameRing, joinFrames, openCallMic, wavBytes, type CallMic } from "./capture";
import { playChime, type ChimeKind } from "./chime";
import { SYSTEM_ENDPOINT_MS, SystemListener, systemListenerAvailable, systemSpeak, systemVoiceAvailable } from "./fallback";
import { builtInVoiceKnows } from "./language";
import { CallPlayer, type PlayerEvents, type Prepare, type Render, type SystemVoice } from "./player";
import { turnQuietMs } from "./turn-end";
import { crestOf, levelDb, Vad } from "./vad";

export type CallPhase = "connecting" | "listening" | "hearing" | "thinking" | "speaking" | "error";
export type CallErrorKind = "microphone-blocked" | "microphone-missing" | "microphone-failed" | "voice-failed" | "service-failed" | "unsupported";

export interface CallSnapshot {
  phase: CallPhase;
  muted: boolean;
  /** What the person is saying, as heard so far. */
  heard: string;
  /** The sentence the bot is saying. */
  caption: string;
  /** `service`: the speech service picked in Settings > Voice, for `service-failed`. */
  error: { kind: CallErrorKind; message?: string; service?: string } | null;
  startedAt: number | null;
  /** The last answered turn's timings. */
  lastTurn: TurnTiming | null;
}

/** One spoken turn's timings in ms, from the moment the person stopped talking. */
export interface TurnTiming {
  endpoint: number;
  transcribed: number;
  sent: number;
  firstAudio: number | null;
  words: number;
}

export interface CallFacts {
  busy: boolean;
  approval: { requestId: string; prompt: string } | null;
  question: { requestId: string; messageId: string; prompt: string } | null;
  /** A step the bot just started: its message and its tool's name. */
  step: { id: string; tool: string } | null;
  /** What to say while the bot works; absent is human. */
  progress?: SpokenProgress;
}

export const progressWords = (key: ProgressLineKey) => t(`call.progress.${key}`);

export interface CallActions {
  send(text: string, callId: string): void;
  decide(requestId: string, allow: boolean): void;
  answer(messageId: string, text: string): void;
  /** The call is over; only for one on which something was sent. */
  ended(callId: string, seconds: number): void;
}

/** The computer's own recognizer, used until the built-in one is on this computer. */
export interface FallbackListener {
  readonly active: boolean;
  readonly failed: boolean;
  start(): void;
  stop(): void | Promise<void>;
}

export interface CallIo {
  fetch: typeof fetch;
  openMic: (onFrame: (frame: Float32Array) => void) => Promise<CallMic>;
  player: (render: Render, prepare: Prepare, events: PlayerEvents, system: SystemVoice | null) => CallPlayer;
  now: () => number;
  /** Null where the computer has no voice of its own. */
  systemVoice: (speed: () => number, language?: string) => SystemVoice | null;
  /** Null where the computer has no recognizer of its own. */
  systemListener: (onSaid: (text: string) => void, language?: string, vocabulary?: string[], onFailed?: (reason?: string, service?: string) => void, onLevel?: (level: number) => void, onWords?: (text: string) => void) => FallbackListener | null;
  /** iOS and Android give the microphone to one listener at a time: with the page's open, the phone's own recognizer or
   * voice silences it or hears nothing. */
  oneMic: () => boolean;
  /** How often to look again while the models are still on their way. */
  pollMs: number;
  chime: (kind: ChimeKind) => Promise<void>;
}

type ModelPhase = { phase: "missing" | "ready" | "downloading" | "failed"; hear?: boolean; speak?: boolean };

const PRE_ROLL_FRAMES = 10;
const PARTIAL_EVERY_MS = 700;
const BARGE_CONFIRM_MS = 160;
const STEP_GAP_MS = 6_000;
const REPLY_WAIT_MS = 15_000;
const FIRST_ANSWER_MS = 3_000;

const defaultIo = (): CallIo => ({
  fetch: (...args) => globalThis.fetch(...args),
  openMic: openCallMic,
  player: (render, prepare, events, system) => new CallPlayer(render, prepare, events, system),
  now: () => performance.now(),
  systemVoice: (speed, language) => (systemVoiceAvailable() ? { use: () => true, speak: (text, signal) => systemSpeak(text, { speed: speed(), signal, language }) } : null),
  systemListener: (onSaid, language, vocabulary, onFailed, onLevel, onWords) => (systemListenerAvailable() ? new SystemListener(onSaid, language, vocabulary, onFailed, onLevel, onWords) : null),
  oneMic: () => phoneVoice() !== null,
  pollMs: 1_500,
  chime: (kind) => playChime(kind),
});

export class VoiceCallSession {
  readonly callId: string;
  private sent = false;
  private snapshot: CallSnapshot = { phase: "connecting", muted: false, heard: "", caption: "", error: null, startedAt: null, lastTurn: null };
  private readonly watchers = new Set<() => void>();
  private readonly io: CallIo;
  private readonly vad = new Vad();
  private readonly ring = new FrameRing(PRE_ROLL_FRAMES);
  private readonly player: CallPlayer;
  private mic: CallMic | null = null;
  private readonly oneMic: boolean;
  private micOpening: Promise<boolean> | null = null;
  /** Settles once the recognizer has let go of the microphone. */
  private listenerGone: Promise<void> = Promise.resolve();
  /** The phone's recognizer has words of a turn it has not finished; with the page's microphone closed, only it can tell
   * that the person is talking. */
  private recognizerMidTurn = false;
  private readonly deviceVoice: boolean;
  private release: (() => void) | null = null;
  private closed = false;
  private ready = false;
  private utterance: Float32Array[] | null = null;
  private heardPrefix = "";
  /** Which utterance the caption belongs to: a late partial for an earlier one is dropped. */
  private utteranceId = 0;
  private partialBusy = false;
  private lastPartialAt = 0;
  private bargeVoicedMs = 0;
  private barging = false;
  private holdTimer: ReturnType<typeof setTimeout> | null = null;
  /** When the words held in heardPrefix were said, for the turn's timings. */
  private heldAt: { stoppedAt: number; endpointAt: number; transcribedAt: number } | null = null;
  private turn = 0;
  private awaitingSince: number | null = null;
  private sawBusy = false;
  private facts: CallFacts = { busy: false, approval: null, question: null, step: null };
  private asked: { kind: "approval"; requestId: string } | { kind: "question"; requestId: string; messageId: string } | null = null;
  private lastStepAt = Number.NEGATIVE_INFINITY;
  private lastStepLine: string | null = null;
  private spokenSteps = new Set<string>();
  private pendingTiming: { stoppedAt: number; timing: TurnTiming } | null = null;
  readonly timings: TurnTiming[] = [];
  /** Which halves of the built-in voice are on this computer; until then the computer's own stand in. */
  private halves = { hear: false, speak: false };
  private waiting: Array<() => void> = [];
  private listener: FallbackListener | null = null;
  /** A reply whose first words have not played yet: talking now is the person's own turn, never a barge-in. */
  private replyUnheard = false;
  private floorWaiters: Array<() => void> = [];
  /** The connect chime: the bot's first words wait for it. */
  private chimed: Promise<void> = Promise.resolve();
  private endChimed = false;
  micLevel = 0;
  voice: string;
  speed: number;
  /** The bot's voice in the voice account set up in Settings, for the "account" choice. */
  accountVoiceId: string | undefined;
  private readonly language: string | undefined;
  /** Who turns a turn's words into text: the built-in hearer, a key on the server, or the computer's recognizer. */
  private readonly hearing: "built-in" | "server" | "system";
  private readonly builtInSpeaks: boolean;
  private readonly accountVoice: boolean;
  private readonly accountService: boolean;
  /** A voice service that stood in while the built-in voice downloaded keeps the call, so the voice never changes
   * mid-call. */
  private accountKept = false;
  private voiceKnown = false;
  private readonly vocabulary: readonly VocabTerm[];

  constructor(
    private readonly bot: { id: string; threadId: string },
    private readonly actions: CallActions,
    opts: { voice: string; speed: number; accountVoiceId?: string; io?: Partial<CallIo>;
      /** The call's language (BCP 47); undefined is English. */
      language?: string;
      /** A key on the server can turn speech into text. */
      serverHears?: boolean;
      /** A voice is set up in Settings. */
      accountVoice?: boolean;
      /** That voice is a voice service (ElevenLabs, Fish Audio…), not the computer's own. */
      accountService?: boolean;
      /** Names the person is likely to say, mended in what is heard. */
      vocabulary?: readonly VocabTerm[] },
  ) {
    this.accountVoiceId = opts.accountVoiceId;
    this.vocabulary = opts.vocabulary ?? [];
    this.language = opts.language;
    const knows = builtInVoiceKnows(opts.language);
    this.hearing = knows ? "built-in" : opts.serverHears ? "server" : "system";
    this.builtInSpeaks = knows;
    this.accountVoice = opts.accountVoice === true;
    this.accountService = this.accountVoice && opts.accountService === true;
    this.io = { ...defaultIo(), ...opts.io };
    this.oneMic = this.io.oneMic();
    this.voice = opts.voice;
    this.speed = opts.speed;
    this.callId = `vc-${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
    const system = this.io.systemVoice(() => this.speed, opts.language);
    this.deviceVoice = system !== null;
    this.player = this.io.player(
      (text, signal) => this.render(text, signal),
      (text, signal) => this.prepareText(text, signal),
      {
        onBlockStart: (text) => this.blockStarted(text),
        onIdle: () => this.refresh(),
        onError: () => {},
      },
      system ? { use: () => this.usesDeviceVoice(), speak: (text, signal) => this.speakWithSystem(system, text, signal) } : null,
    );
    this.listener = this.io.systemListener((text) => this.heardBySystem(text), opts.language, vocabularyHints(this.vocabulary), (reason, service) => this.listenerFailed(reason, service), (level) => {
      if (this.oneMic && !this.mic) this.micLevel = level;
    }, (text) => {
      if (!this.oneMic || this.closed) return;
      this.recognizerMidTurn = true;
      this.set({ heard: [this.heardPrefix, text].filter(Boolean).join(" ") });
    });
  }

  subscribe(fn: () => void): () => void {
    this.watchers.add(fn);
    return () => this.watchers.delete(fn);
  }

  get state(): CallSnapshot {
    return this.snapshot;
  }

  botLevel(): number {
    return this.player.level();
  }

  private set(patch: Partial<CallSnapshot>): void {
    if (this.closed) return;
    this.snapshot = { ...this.snapshot, ...patch };
    for (const fn of Array.from(this.watchers)) fn();
  }

  private speaksWithAccount(): boolean {
    if (this.voice === "account" || (!this.builtInSpeaks && this.accountVoice)) return true;
    if (this.accountService && this.voiceKnown && !this.halves.speak) this.accountKept = true;
    return this.accountKept;
  }

  private usesDeviceVoice(): boolean {
    return this.deviceVoice && !this.speaksWithAccount() && !this.halves.speak;
  }

  /** Whether the page's own turns are turned into text, rather than the computer's recognizer hearing on its own. */
  private pageHears(): boolean {
    return this.hearing === "server" || this.halves.hear;
  }

  /** The phase follows from who holds the floor. */
  private refresh(): void {
    if (!this.player.speaking) this.replyUnheard = false;
    if (this.floorFree()) for (const fn of this.floorWaiters.splice(0)) fn();
    if (this.closed || this.snapshot.phase === "error" || !this.ready) return;
    const now = this.io.now();
    if (this.awaitingSince !== null && !this.facts.busy && (this.sawBusy || now - this.awaitingSince > REPLY_WAIT_MS) && !this.player.speaking) {
      this.awaitingSince = null;
    }
    const phase: CallPhase = this.utterance && !this.barging
      ? "hearing"
      : this.player.speaking
        ? "speaking"
        : this.awaitingSince !== null || (this.facts.busy && !this.asked)
          ? "thinking"
          : "listening";
    if (phase !== this.snapshot.phase) this.set({ phase, ...(phase === "listening" ? { caption: "" } : {}) });
    this.syncListener();
  }

  /** The computer's recognizer listens only while the built-in one is missing and nobody else holds the floor: it has no
   * echo canceller, so it must never hear the bot. */
  private syncListener(): void {
    const listener = this.listener;
    if (!listener) return this.syncMic();
    const want = this.ready && !this.closed && (!this.pageHears() || this.recognizerMidTurn) && !listener.failed && !this.snapshot.muted && (!this.player.speaking || this.replyUnheard);
    if (want && !listener.active) {
      if (this.oneMic) this.closeMic();
      listener.start();
    } else if (!want && listener.active) this.stopListener();
    this.syncMic();
  }

  private stopListener(): void {
    if (this.oneMic) this.micLevel = 0;
    this.recognizerMidTurn = false;
    this.armHold();
    this.listenerGone = Promise.resolve(this.listener?.stop()).catch(() => undefined);
  }

  private closeMic(): void {
    this.mic?.close();
    this.mic = null;
    this.utterance = null;
    if (this.barging) {
      this.barging = false;
      this.player.duck(false);
    }
    this.vad.reset();
  }

  /** Whether the page's own microphone is what hears the call now. */
  private pageMicWanted(): boolean {
    if (this.closed || this.snapshot.phase === "error") return false;
    if (!this.oneMic) return true;
    // it stays closed between the sentences of a reply the phone's own voice reads
    if (this.player.systemSpeaking || (this.player.speaking && this.usesDeviceVoice()) || this.recognizerMidTurn) return false;
    return this.pageHears() || !this.listener || this.listener.failed;
  }

  private syncMic(): void {
    if (this.oneMic && this.ready && !this.mic && this.pageMicWanted()) void this.openMic();
  }

  /** False when the call cannot be heard; the snapshot then says why. */
  private openMic(): Promise<boolean> {
    return (this.micOpening ??= this.takeMic().finally(() => {
      this.micOpening = null;
      this.syncMic();
    }));
  }

  private async takeMic(): Promise<boolean> {
    await this.listenerGone;
    if (!this.pageMicWanted()) return !this.closed;
    try {
      const opened = await this.io.openMic((frame) => this.onFrame(frame));
      if (!this.pageMicWanted()) {
        opened.close();
        return !this.closed;
      }
      this.mic = opened;
      if (this.snapshot.muted) opened.setMuted(true);
      return true;
    } catch (error) {
      this.set({ phase: "error", error: { kind: error instanceof MicError ? error.reason : "microphone-failed" } });
      return false;
    }
  }

  private async speakWithSystem(system: SystemVoice, text: string, signal: AbortSignal): Promise<void> {
    if (this.oneMic) {
      await this.micOpening;
      if (signal.aborted) return this.syncMic();
      this.closeMic();
      await this.listenerGone;
      if (signal.aborted) return this.syncMic();
    }
    await system.speak(text, signal);
  }

  /** With nothing else to hear the call, a recognizer that refused would leave it listening to nobody. */
  private listenerFailed(reason?: string, service?: string): void {
    if (this.closed) return;
    this.recognizerMidTurn = false;
    this.armHold();
    if (this.hearing !== "system") return this.syncMic();
    const blocked = reason === "mic-denied" || reason === "microphone-blocked";
    if (service && reason?.startsWith("service-")) return this.set({ phase: "error", error: { kind: "service-failed", service } });
    this.set({ phase: "error", error: { kind: blocked ? "microphone-blocked" : "microphone-failed" } });
  }

  /** A turn the built-in hearer could not take: when the built-in voice stopped running here, the call hands over to
   * Take turns instead of dropping every turn after it. */
  private async hearingFailed(): Promise<void> {
    if (this.closed || this.hearing !== "built-in") return;
    const res = await this.io.fetch("/api/voice/local").catch(() => null);
    if (!res?.ok || this.closed) return;
    const body = (await res.json().catch(() => null)) as { available?: boolean } | null;
    if (body?.available !== false || this.closed) return;
    this.closeMic();
    this.set({ phase: "error", error: { kind: "unsupported" } });
  }

  private mend(text: string): string {
    return mendTranscript(text, this.vocabulary, deviceKnownWord());
  }

  private heardBySystem(heard: string): void {
    if (this.closed || (this.pageHears() && !this.recognizerMidTurn)) return;
    this.recognizerMidTurn = false;
    const text = this.mend(heard);
    this.utterance = null;
    this.vad.reset();
    const now = this.io.now();
    const stoppedAt = Math.max(this.vad.lastVoiceAt, now - SYSTEM_ENDPOINT_MS);
    this.hold([this.heardPrefix, text].filter(Boolean).join(" ").trim(), { stoppedAt, endpointAt: now, transcribedAt: now });
    if (this.oneMic) this.syncListener();
  }

  /** Keeps what was heard until the person has been quiet for a real pause; words they add before then join it. */
  private hold(said: string, at: { stoppedAt: number; endpointAt: number; transcribedAt: number }): void {
    this.heardPrefix = said;
    this.heldAt = at;
    this.set({ heard: said });
    this.armHold();
  }

  private armHold(): void {
    if (this.holdTimer) clearTimeout(this.holdTimer);
    this.holdTimer = null;
    if (!this.heardPrefix || !this.heldAt || this.utterance || this.recognizerMidTurn || this.closed) return;
    const quiet = turnQuietMs(this.heardPrefix);
    const lastWord = Math.max(this.vad.lastVoiceAt, this.heldAt.stoppedAt);
    this.holdTimer = setTimeout(() => {
      this.holdTimer = null;
      if (this.utterance || this.recognizerMidTurn || this.closed || !this.heldAt) return;
      // a voice just starting again counts from its own last sound
      if (this.vad.lastVoiceAt > lastWord) return this.armHold();
      const said = this.heardPrefix;
      const at = this.heldAt;
      this.heardPrefix = "";
      this.heldAt = null;
      this.submit(said, at);
    }, Math.max(0, lastWord + quiet - this.io.now()));
  }

  /** Resolves once the named half has arrived. */
  private whenReady(half: "hear" | "speak"): Promise<void> {
    if (this.halves[half] || this.closed) return Promise.resolve();
    return new Promise((resolve) => {
      const check = () => {
        if (this.halves[half] || this.closed) {
          this.waiting = this.waiting.filter((fn) => fn !== check);
          resolve();
        }
      };
      this.waiting.push(check);
    });
  }

  /** The call starts as soon as the microphone is open, whether or not the built-in voice has arrived yet. */
  async start(): Promise<void> {
    const answered = new Promise<void>((resolve) => {
      void this.watchVoice(resolve).catch(() => undefined).finally(resolve);
    });
    // who listens on a phone depends on whether the built-in hearer is ready
    if (this.oneMic) await Promise.race([answered, new Promise((resolve) => setTimeout(resolve, FIRST_ANSWER_MS))]);
    if (this.pageMicWanted() && !(await this.openMic())) return;
    if (this.closed || this.snapshot.error?.kind === "unsupported") return;
    this.release = claimCallReplies({ botId: this.bot.id, threadId: this.bot.threadId, sink: { begin: () => this.replyStream() } });
    this.chimed = this.io.chime("start").catch(() => undefined);
    // the phone's recognizer takes the audio session, which would cut the chime off
    if (this.oneMic && !this.mic) {
      await this.chimed;
      if (this.closed || this.state.error) return;
    }
    this.ready = true;
    this.set({ phase: "listening", startedAt: Date.now() });
    this.refresh();
  }

  /** Asks for the models (a call's request outranks the background download) and follows them in; a failed download
   * is asked for again later while the computer's own voice carries on. */
  private async watchVoice(answered: () => void): Promise<void> {
    const status = async (): Promise<{ available: boolean; model: ModelPhase }> => {
      const res = await this.io.fetch("/api/voice/local");
      if (!res.ok) throw new Error(`the voice service answered ${res.status}`);
      return res.json();
    };
    const prepare = () => this.io.fetch("/api/voice/local/prepare", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" }).catch(() => undefined);
    const first = await status();
    if (!first.available) {
      this.mic?.close();
      this.mic = null;
      this.set({ phase: "error", error: { kind: "unsupported" } });
      return;
    }
    this.take(first.model);
    answered();
    const needed = () => (this.hearing === "built-in" && !this.halves.hear) || (this.builtInSpeaks && !this.halves.speak);
    if (!needed()) return;
    void prepare();
    let askedAt = this.io.now();
    while (!this.closed && needed()) {
      await new Promise((resolve) => setTimeout(resolve, this.io.pollMs));
      if (this.closed) return;
      const now = await status().catch(() => null);
      if (!now) continue;
      this.take(now.model);
      if (now.model.phase === "failed" && this.io.now() - askedAt > 60_000) {
        askedAt = this.io.now();
        void prepare();
      }
    }
  }

  private take(model: ModelPhase): void {
    const hear = this.hearing === "built-in" && (model.phase === "ready" || model.hear === true);
    const speak = this.builtInSpeaks && (model.phase === "ready" || model.speak === true);
    this.voiceKnown = true;
    if (hear === this.halves.hear && speak === this.halves.speak) return;
    this.halves = { hear, speak };
    for (const fn of Array.from(this.waiting)) fn();
    this.syncListener();
  }

  private async render(text: string, signal: AbortSignal): Promise<ArrayBuffer> {
    if (this.speaksWithAccount()) {
      const res = await this.io.fetch("/api/tts/speak", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text, voiceId: this.accountVoiceId }),
        signal,
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? `the voice answered ${res.status}`);
      return res.arrayBuffer();
    }
    if (!this.builtInSpeaks) throw new Error(`no voice here speaks ${this.language}`);
    await this.whenReady("speak");
    const res = await this.io.fetch("/api/voice/local/speak", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text, voice: this.voice, speed: this.speed }),
      signal,
    });
    if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? `the voice answered ${res.status}`);
    return res.arrayBuffer();
  }

  private async prepareText(text: string, signal: AbortSignal): Promise<string[]> {
    const res = await this.io.fetch("/api/tts/prepare", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text }),
      signal,
    });
    const body = (await res.json().catch(() => ({}))) as { utterances?: string[] };
    return body.utterances ?? [text];
  }

  /** The person is not in the middle of a turn: nothing being said, nothing heard waiting to be sent. */
  private floorFree(): boolean {
    return this.closed || (!this.utterance && !this.recognizerMidTurn && !this.heardPrefix);
  }

  /** A reply's first words wait for the connect chime and for the person to finish what they are saying. */
  private async replyGate(index: number): Promise<void> {
    await this.chimed;
    if (index === 0 && !this.floorFree()) await new Promise<void>((resolve) => this.floorWaiters.push(resolve));
    this.replyUnheard = false;
    this.syncListener();
    if (this.oneMic) await this.listenerGone;
  }

  private replyStream(): SpeechStream {
    this.replyUnheard = true;
    const stream = this.player.begin((_text, index) => this.replyGate(index));
    this.refresh();
    return stream;
  }

  private say(text: string): Promise<void> {
    this.replyUnheard = false;
    return this.player.say(text);
  }

  private blockStarted(text: string): void {
    const pending = this.pendingTiming;
    if (pending) {
      pending.timing.firstAudio = Math.round(this.io.now() - pending.stoppedAt);
      this.pendingTiming = null;
    }
    this.set({ caption: text, ...(pending ? { lastTurn: { ...pending.timing } } : {}) });
    this.refresh();
  }

  private onFrame(frame: Float32Array): void {
    if (this.closed) return;
    const level = levelDb(frame);
    this.micLevel = 0;
    if (this.snapshot.muted) return;
    const now = this.io.now();
    const botTalking = this.player.speaking && !this.replyUnheard;
    const event = this.vad.feed(level, FRAME_MS, now, botTalking, crestOf(frame));
    this.micLevel = this.vad.speaking ? this.vad.gated(level) : 0;
    // The computer's own voice plays outside the echo canceller: while it talks the call takes turns.
    if (!this.ready || (this.player.systemSpeaking && event === "start")) {
      if (event === "start") this.vad.reset();
      return;
    }
    if (this.utterance) this.utterance.push(frame);
    else this.ring.push(frame);

    if (event === "start") {
      if (this.holdTimer) {
        clearTimeout(this.holdTimer);
        this.holdTimer = null;
      }
      this.utterance = this.ring.take();
      this.utteranceId += 1;
      this.set({ heard: this.heardPrefix });
      if (botTalking) {
        this.barging = true;
        this.bargeVoicedMs = 0;
        this.player.duck(true);
      }
      this.refresh();
      return;
    }
    if (this.barging && this.utterance && this.vad.lastVoiceAt === now) {
      this.bargeVoicedMs += FRAME_MS;
      if (this.bargeVoicedMs >= BARGE_CONFIRM_MS) {
        this.barging = false;
        this.player.stop();
        this.set({ caption: "", heard: this.heardPrefix });
        this.refresh();
      }
    }
    if (this.utterance && !this.barging && now - this.lastPartialAt > PARTIAL_EVERY_MS) {
      this.lastPartialAt = now;
      void this.partial();
    }
    if (event === "end") void this.finishUtterance(now);
  }

  private async partial(): Promise<void> {
    if (this.partialBusy || !this.utterance || this.hearing !== "built-in" || !this.halves.hear) return;
    this.partialBusy = true;
    const id = this.utteranceId;
    try {
      const text = await this.transcribe(joinFrames(this.utterance), true);
      if (id === this.utteranceId && this.utterance && text) this.set({ heard: [this.heardPrefix, text].filter(Boolean).join(" ") });
    } catch {
    } finally {
      this.partialBusy = false;
    }
  }

  private async transcribe(samples: Float32Array, partial = false): Promise<string> {
    const url = this.hearing === "server"
      ? `/api/tts/transcribe?language=${encodeURIComponent(this.language ?? "")}`
      : `/api/voice/local/transcribe${partial ? "?partial=1" : ""}`;
    const res = await this.io.fetch(url, { method: "POST", headers: { "content-type": "audio/wav" }, body: wavBytes(samples, CAPTURE_RATE) });
    if (!res.ok) throw new Error(`transcription answered ${res.status}`);
    return this.mend(String(((await res.json()) as { text?: string }).text ?? "").trim());
  }

  private async finishUtterance(endedAt: number): Promise<void> {
    const frames = this.utterance ?? [];
    this.utterance = null;
    const stoppedAt = this.vad.lastVoiceAt || endedAt;
    if (this.barging) {
      this.barging = false;
      this.player.duck(false);
      this.refresh();
      return;
    }
    this.turn += 1;
    const turn = this.turn;
    this.refresh();
    if (!this.pageHears()) {
      // The computer's recognizer has this turn; with none, the words wait for the built-in one.
      if (this.hearing === "system" || (this.listener && !this.listener.failed)) {
        this.armHold();
        return;
      }
      await this.whenReady("hear");
      if (this.closed || turn !== this.turn) return;
    }
    const voicedFrames = Math.max(1, frames.length - Math.floor((this.vad.endMs - 160) / FRAME_MS));
    const samples = joinFrames(frames.slice(0, voicedFrames));
    let text = "";
    try {
      text = await this.transcribe(samples);
    } catch {
      text = "";
      void this.hearingFailed();
    }
    if (this.closed || turn !== this.turn) return;
    const transcribedAt = this.io.now();
    if (!text) {
      this.set({ heard: this.heardPrefix });
      if (this.heardPrefix) this.armHold();
      else this.refresh();
      return;
    }
    const said = [this.heardPrefix, text].filter(Boolean).join(" ").trim();
    this.hold(said, { stoppedAt, endpointAt: endedAt, transcribedAt });
  }

  private submit(said: string, at: { stoppedAt: number; endpointAt: number; transcribedAt: number }): void {
    const asked = this.asked;
    if (asked?.kind === "approval") {
      if (YES.test(said) || NO.test(said)) {
        this.asked = null;
        this.actions.decide(asked.requestId, YES.test(said));
        this.awaitingSince = this.io.now();
        this.sawBusy = false;
      } else {
        void this.say(t("call.confirmYesNo"));
      }
      this.refresh();
      return;
    }
    if (asked?.kind === "question") {
      this.asked = null;
      this.actions.answer(asked.messageId, said);
    } else {
      this.actions.send(said, this.callId);
      this.sent = true;
    }
    this.set({ heard: "" });
    const sentAt = this.io.now();
    const timing: TurnTiming = {
      endpoint: Math.round(at.endpointAt - at.stoppedAt),
      transcribed: Math.round(at.transcribedAt - at.stoppedAt),
      sent: Math.round(sentAt - at.stoppedAt),
      firstAudio: null,
      words: said.split(/\s+/).length,
    };
    this.timings.push(timing);
    this.pendingTiming = { stoppedAt: at.stoppedAt, timing };
    this.awaitingSince = sentAt;
    this.sawBusy = false;
    this.refresh();
  }

  /** What the chat shows now: busy, an approval or question to read out, a step just started. */
  update(facts: CallFacts): void {
    this.facts = facts;
    if (facts.busy) this.sawBusy = true;
    if (!this.ready) return;
    if (this.asked?.kind === "approval" && facts.approval?.requestId !== this.asked.requestId) this.asked = null;
    if (this.asked?.kind === "question" && facts.question?.requestId !== this.asked.requestId) this.asked = null;
    if (facts.approval && !this.asked) {
      this.asked = { kind: "approval", requestId: facts.approval.requestId };
      void this.say(facts.approval.prompt);
    } else if (facts.question && !this.asked) {
      this.asked = { kind: "question", requestId: facts.question.requestId, messageId: facts.question.messageId };
      void this.say(facts.question.prompt);
    } else if (facts.step && facts.busy && !this.spokenSteps.has(facts.step.id)) {
      this.spokenSteps.add(facts.step.id);
      const now = this.io.now();
      const line = !this.player.speaking && !this.utterance && now - this.lastStepAt > STEP_GAP_MS
        ? spokenProgressLine(facts.step.tool, facts.progress ?? DEFAULT_SPOKEN_PROGRESS, this.lastStepLine, progressWords)
        : null;
      if (line) {
        this.lastStepAt = now;
        this.lastStepLine = line;
        void this.say(line);
      }
    }
    this.refresh();
  }

  /** Steps that were already in the chat before the call started are never read out. */
  skipSteps(ids: Iterable<string>): void {
    for (const id of ids) this.spokenSteps.add(id);
  }

  setMuted(muted: boolean): void {
    this.mic?.setMuted(muted);
    if (muted) {
      this.utterance = null;
      this.vad.reset();
      if (this.barging) {
        this.barging = false;
        this.player.duck(false);
      }
    }
    this.set(muted ? { muted, heard: "" } : { muted });
    this.refresh();
  }

  setVoice(voice: string, speed: number): void {
    this.voice = voice;
    this.speed = speed;
  }

  /** The person tapped the bot quiet. */
  interrupt(): void {
    this.player.stop();
    this.set({ caption: "", heard: "" });
    this.refresh();
  }

  preview(text: string): void {
    void this.say(text);
  }

  /** The hang-up sound, once, and only for a call that connected. */
  endChime(): void {
    if (this.endChimed || !this.ready) return;
    this.endChimed = true;
    void this.io.chime("end").catch(() => undefined);
  }

  close(): void {
    if (this.closed) return;
    this.endChime();
    this.closed = true;
    for (const fn of this.floorWaiters.splice(0)) fn();
    this.listener?.stop();
    for (const fn of Array.from(this.waiting)) fn();
    this.snapshot = { ...this.snapshot, heard: "", caption: "" };
    if (this.holdTimer) clearTimeout(this.holdTimer);
    this.release?.();
    this.mic?.close();
    this.player.close();
    this.watchers.clear();
    if (this.sent) this.actions.ended(this.callId, Math.max(0, Math.round((Date.now() - (this.snapshot.startedAt ?? Date.now())) / 1000)));
  }
}
