import { api, errorText, events } from "./api";
import { recordingToAudio, spoken } from "./speech";
import { remote } from "./remote";
import { app } from "./state.svelte";
import type { SpeechStatus } from "./types";

const AUTO = "silas.readAloud";
const VOICE = "silas.voice";
const SPEED = "silas.voiceSpeed";
const LONGEST_SECONDS = 600;
const BARS = 36;

function stored(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function store(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* the choice lasts for this session only */
  }
}

function microphoneProblem(error: unknown): string {
  const name = error instanceof DOMException ? error.name : "";
  if (name === "NotFoundError") return "No microphone was found. Plug one in and try again.";
  if (name === "NotReadableError") return "Another app is using the microphone, or it was unplugged.";
  if (name === "NotAllowedError") return "Silas isn't allowed to use the microphone. Allow it in your computer's privacy settings, under Microphone, and try again.";
  return errorText(error);
}

interface Recording {
  draftKey: string;
  /** Where the words go in the draft. */
  at: number;
  stream: MediaStream;
  recorder: MediaRecorder;
  meter: AudioContext;
  timer: ReturnType<typeof setInterval>;
}

class VoiceStore {
  status = $state<SpeechStatus | null>(null);
  progress = $state<{ downloaded: number; total: number } | null>(null);
  setupOpen = $state(false);
  failure = $state<string | null>(null);

  phase = $state<"idle" | "asking" | "listening" | "writing">("idle");
  /** The draft that dictated words go to. */
  draftKey = $state<string | null>(null);
  seconds = $state(0);
  levels = $state<number[]>([]);
  /** Set when words reach a draft, so its text field can put the cursor after them. */
  landed = $state<{ draftKey: string; cursor: number } | null>(null);

  /** The message being read aloud; empty for text that isn't a message. */
  reading = $state<string | null>(null);
  auto = $state(stored(AUTO) === "on");
  voices = $state.raw<SpeechSynthesisVoice[]>([]);
  voiceName = $state(stored(VOICE) ?? "");
  speed = $state(Number(stored(SPEED)) || 1);

  canDictate = $derived(!!this.status?.supported && !!navigator.mediaDevices?.getUserMedia && "MediaRecorder" in window);
  canRead = $derived(this.voices.length > 0);
  percent = $derived(this.progress ? Math.min(100, Math.floor((this.progress.downloaded / this.progress.total) * 100)) : null);

  private recording: Recording | null = null;
  private attempt = 0;
  /** Chromium drops an utterance's events once nothing refers to it. */
  private queue: SpeechSynthesisUtterance[] = [];
  private started = false;

  start() {
    if (this.started) return;
    this.started = true;
    if ("speechSynthesis" in window) {
      const load = () => (this.voices = speechSynthesis.getVoices());
      load();
      speechSynthesis.addEventListener?.("voiceschanged", load);
    }
    if (remote.active) return;
    void events.onSpeechProgress((progress) => (this.progress = progress));
    api.speechStatus().then((status) => (this.status = status)).catch(() => {});
  }

  async install() {
    if (this.status?.installing) return;
    this.failure = null;
    this.progress = null;
    if (this.status) this.status.installing = true;
    try {
      this.status = await api.speechInstall();
      if (!this.setupOpen) app.toast("Dictation is ready. Press the microphone to talk.");
      this.setupOpen = false;
    } catch (error) {
      this.failure = errorText(error);
      if (this.status) this.status.installing = false;
    } finally {
      this.progress = null;
    }
  }

  async uninstall() {
    try {
      this.status = await api.speechRemove();
    } catch (error) {
      app.toast(errorText(error), "warn");
    }
  }

  async listen(draftKey: string, at: number) {
    if (this.phase !== "idle" || !this.canDictate) return;
    this.hush();
    if (!this.status?.ready) {
      this.setupOpen = true;
      return;
    }
    const attempt = ++this.attempt;
    this.phase = "asking";
    this.draftKey = draftKey;
    this.seconds = 0;
    this.levels = Array(BARS).fill(0);
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    } catch (error) {
      if (attempt !== this.attempt) return;
      this.reset();
      app.toast(microphoneProblem(error), "warn");
      return;
    }
    if (attempt !== this.attempt) {
      stream.getTracks().forEach((track) => track.stop());
      return;
    }
    const meter = new AudioContext();
    const analyser = meter.createAnalyser();
    analyser.fftSize = 1024;
    meter.createMediaStreamSource(stream).connect(analyser);
    const wave = new Float32Array(analyser.fftSize);
    const began = Date.now();
    const timer = setInterval(() => {
      analyser.getFloatTimeDomainData(wave);
      const loudness = Math.sqrt(wave.reduce((sum, value) => sum + value * value, 0) / wave.length);
      this.levels = [...this.levels.slice(1), Math.min(1, loudness * 6)];
      this.seconds = Math.floor((Date.now() - began) / 1000);
      if (this.seconds >= LONGEST_SECONDS) void this.finish();
    }, 90);
    const recorder = new MediaRecorder(stream);
    recorder.start();
    this.recording = { draftKey, at, stream, recorder, meter, timer };
    this.phase = "listening";
  }

  /** Stops listening and puts the words in the draft. */
  async finish() {
    if (this.phase === "asking") return this.cancel();
    const recording = this.recording;
    if (this.phase !== "listening" || !recording) return;
    this.phase = "writing";
    const attempt = this.attempt;
    try {
      const { recorder } = recording;
      const parts: Blob[] = [];
      const stopped = new Promise((done) => recorder.addEventListener("stop", done, { once: true }));
      recorder.addEventListener("dataavailable", (event) => parts.push(event.data));
      if (recorder.state === "inactive") throw new Error("The microphone stopped before Silas could save the recording.");
      recorder.stop();
      await stopped;
      this.release();
      const text = await api.speechTranscribe(await recordingToAudio(new Blob(parts, { type: recorder.mimeType })));
      if (attempt !== this.attempt) return;
      if (text) this.insert(recording, text);
      else app.toast("Silas didn't hear any words.", "warn");
    } catch (error) {
      if (attempt === this.attempt) app.toast(errorText(error), "warn");
    } finally {
      this.release();
      if (attempt === this.attempt) this.reset();
    }
  }

  cancel() {
    this.attempt += 1;
    this.release();
    this.reset();
  }

  private release() {
    const recording = this.recording;
    if (!recording) return;
    this.recording = null;
    clearInterval(recording.timer);
    if (recording.recorder.state !== "inactive") recording.recorder.stop();
    recording.stream.getTracks().forEach((track) => track.stop());
    void recording.meter.close();
  }

  private reset() {
    this.phase = "idle";
    this.draftKey = null;
  }

  private insert({ draftKey, at }: Recording, text: string) {
    const draft = app.drafts[draftKey] ?? "";
    const before = draft.slice(0, at);
    const after = draft.slice(at);
    const words = `${before && !/\s$/.test(before) ? " " : ""}${text}${after && !/^\s/.test(after) ? " " : ""}`;
    app.drafts[draftKey] = before + words + after;
    this.landed = { draftKey, cursor: before.length + words.length };
  }

  setAuto(on: boolean) {
    this.auto = on;
    store(AUTO, on ? "on" : "off");
    if (!on) this.hush();
  }

  setVoice(name: string) {
    this.voiceName = name;
    store(VOICE, name);
  }

  setSpeed(speed: number) {
    this.speed = speed;
    store(SPEED, String(speed));
  }

  /** The chosen voice, or one on this device that speaks the person's language. */
  private voice(): SpeechSynthesisVoice | undefined {
    const chosen = this.voices.find((voice) => voice.name === this.voiceName);
    if (chosen) return chosen;
    const own = this.voices.filter((voice) => voice.localService);
    const language = navigator.language.toLowerCase();
    const speaks = (code: string) => own.find((voice) => voice.lang.toLowerCase().replace("_", "-").startsWith(code));
    return speaks(language) ?? speaks(language.split("-")[0]) ?? own.find((voice) => voice.default) ?? own[0];
  }

  read(id: string, text: string) {
    this.hush();
    this.enqueue(id, text);
  }

  /** Reads a new reply after any that is still being read. */
  heard(id: string, text: string) {
    if (this.auto && this.phase === "idle") this.enqueue(id, text);
  }

  private enqueue(id: string, text: string) {
    const voice = this.voice();
    if (!voice) return;
    for (const part of spoken(text)) {
      const utterance = new SpeechSynthesisUtterance(part);
      utterance.voice = voice;
      utterance.lang = voice.lang;
      utterance.rate = this.speed;
      const done = () => {
        const at = this.queue.indexOf(utterance);
        if (at < 0) return;
        this.queue.splice(at, 1);
        if (!this.queue.length) this.reading = null;
      };
      utterance.addEventListener("start", () => {
        if (this.queue.includes(utterance)) this.reading = id;
      });
      utterance.addEventListener("end", done);
      utterance.addEventListener("error", done);
      this.queue.push(utterance);
      this.reading ??= id;
      speechSynthesis.speak(utterance);
    }
  }

  hush() {
    this.queue = [];
    this.reading = null;
    if ("speechSynthesis" in window) speechSynthesis.cancel();
  }
}

export const voice = new VoiceStore();
