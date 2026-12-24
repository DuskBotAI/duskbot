// The device's own voice, for when the window's server has none that can speak: the phone app's native speech
// (AVSpeechSynthesizer, Android TextToSpeech), else the page's Web Speech voices in the desktop app or a browser.
import { useSyncExternalStore } from "react";
import { phoneVoice } from "./voice-input/device";

export type DeviceSpeakResult = "done" | "stopped" | "failed";

export interface DeviceSpeakOptions {
  /** A BCP 47 tag; unset follows the device. */
  language?: string;
  /** 1 is the voice's normal pace. */
  rate?: number;
  /** A Web Speech voiceURI or name picked on this device; native voices pick their own. */
  voiceId?: string;
  onStart?: () => void;
}

export interface DeviceSpeaker {
  /** Says one stretch of text; settles when it is done, stopped or failed. */
  speak(text: string, options?: DeviceSpeakOptions): Promise<DeviceSpeakResult>;
  /** Stops at once and settles every pending speak as stopped. */
  stop(): void;
}

// about 13 s at a normal pace: chrome cuts an utterance off around 15 s
const CHUNK_CHARS = 180;

/** Sentences, with any long one split at its last comma or space before the cutoff, so each piece is short enough
 * for every browser to finish and the caption can follow along. */
export function speakableChunks(text: string, language?: string): string[] {
  const value = text.replace(/\s+/g, " ").trim();
  if (!value) return [];
  let sentences: string[];
  const Segmenter = (Intl as { Segmenter?: typeof Intl.Segmenter }).Segmenter;
  if (Segmenter) {
    sentences = [...new Segmenter(language, { granularity: "sentence" }).segment(value)].map((part) => part.segment.trim());
  } else {
    sentences = value.match(/[^.!?。！？]+[.!?。！？]*["')\]]*\s*/g)?.map((part) => part.trim()) ?? [value];
  }
  const out: string[] = [];
  for (const sentence of sentences.filter(Boolean)) {
    let rest = sentence;
    while (rest.length > CHUNK_CHARS) {
      const window = rest.slice(0, CHUNK_CHARS);
      const cut = Math.max(window.lastIndexOf(", "), window.lastIndexOf("; "), window.lastIndexOf(": "));
      const at = cut > CHUNK_CHARS / 3 ? cut + 1 : window.lastIndexOf(" ") > CHUNK_CHARS / 3 ? window.lastIndexOf(" ") : CHUNK_CHARS;
      out.push(rest.slice(0, at).trim());
      rest = rest.slice(at).trim();
    }
    if (rest) out.push(rest);
  }
  return out;
}

// apple's novelty and eloquence voices are listed beside the natural ones in every browser on a mac
const NOVELTY = /^(albert|bad news|bahh|bells|boing|bubbles|cellos|deranged|eddy|flo|good news|grandma|grandpa|hysterical|jester|organ|reed|rocko|sandy|shelley|superstar|trinoids|whisper|wobble|zarvox|pipe organ)\b/i;

/** The most natural voice installed for a language: Premium or Enhanced on Apple devices, a Natural online voice in
 * Edge, Google's voices in Chrome, else the voice the person chose in their system settings while it speaks that
 * language. */
export function bestSystemVoice(voices: readonly SpeechSynthesisVoice[], language = globalThis.navigator?.language ?? "en-US"): SpeechSynthesisVoice | null {
  const wanted = language.replace("_", "-").toLowerCase();
  const base = wanted.split("-")[0]!;
  const langOf = (voice: SpeechSynthesisVoice) => voice.lang.replace("_", "-").toLowerCase();
  const regionOf = (tag: string) => tag.split("-").find((part, index) => index > 0 && /^[a-z]{2}$|^\d{3}$/.test(part)) ?? "";
  const device = (globalThis.navigator?.language ?? "").replace("_", "-").toLowerCase();
  // a voice from another region of the language speaks it with that region's accent (pt-PT for a Brazilian), whatever its
  // quality, unless it is the voice the person chose for their computer
  const region = regionOf(wanted) || (device.split("-")[0] === base ? regionOf(device) : "");
  const usable = voices.filter((voice) => !NOVELTY.test(voice.name));
  const matching = usable.filter((voice) => langOf(voice).startsWith(base));
  const pool = matching.length ? matching : usable.filter((voice) => voice.lang.toLowerCase().startsWith("en"));
  const score = (voice: SpeechSynthesisVoice) =>
    (/premium/i.test(voice.name) ? 40 : 0) + (/natural/i.test(voice.name) ? 35 : 0) + (/enhanced/i.test(voice.name) ? 30 : 0)
    + (/siri/i.test(voice.name) ? 20 : 0) + (/^google/i.test(voice.name) ? 10 : 0)
    + (voice.default ? 8 : 0) + ((region && regionOf(langOf(voice)) === region) || voice.default ? 1000 : 0) + (voice.localService ? 2 : 0);
  return [...pool].sort((a, b) => score(b) - score(a))[0] ?? null;
}

function synth(): SpeechSynthesis | null {
  if (typeof window === "undefined") return null;
  return typeof window.speechSynthesis !== "undefined" && typeof window.SpeechSynthesisUtterance !== "undefined" ? window.speechSynthesis : null;
}

// a page's voices arrive late in chrome: none known yet counts as some, until they have had time to come
type VoiceList = "unknown" | "some" | "none";
let voiceList: VoiceList = "unknown";
let watched: SpeechSynthesis | null = null;
const listWatchers = new Set<() => void>();
const VOICES_WAIT_MS = 2_500;

function settleVoices(next: VoiceList): void {
  if (voiceList === next) return;
  voiceList = next;
  for (const fn of Array.from(listWatchers)) fn();
}

function watchVoices(speech: SpeechSynthesis): void {
  if (speech.getVoices().length) settleVoices("some");
  if (watched === speech) return;
  watched = speech;
  if (!speech.getVoices().length) voiceList = "unknown";
  speech.addEventListener?.("voiceschanged", () => {
    if (watched === speech && speech.getVoices().length) settleVoices("some");
  });
  setTimeout(() => {
    if (watched === speech && voiceList === "unknown") settleVoices(speech.getVoices().length ? "some" : "none");
  }, VOICES_WAIT_MS);
}

/** Calls back when it turns out whether the page has any voices. */
export function onDeviceVoiceChange(fn: () => void): () => void {
  listWatchers.add(fn);
  const speech = synth();
  if (speech) watchVoices(speech);
  return () => {
    listWatchers.delete(fn);
  };
}

/** Whether this page can speak through Web Speech: the desktop app on a Mac or a Windows PC, or a browser. Electron on
 * Linux lists no voices, and a browser with none (no speech-dispatcher, say) is left out once its list has come. */
export function webVoiceAvailable(): boolean {
  const speech = synth();
  if (!speech) return false;
  const platform = window.duskDesktop?.platform;
  if (platform !== undefined && platform !== "darwin" && platform !== "win32") return false;
  watchVoices(speech);
  return voiceList !== "none";
}

// chrome drops an utterance that is garbage collected mid-speech, and with it its end event
const speaking = new Set<SpeechSynthesisUtterance>();
const pendingWeb = new Set<(result: DeviceSpeakResult) => void>();

export const webSpeaker: DeviceSpeaker = {
  speak(text, { language, rate = 1, voiceId, onStart } = {}) {
    const speech = synth();
    const value = text.trim();
    if (!speech || !value) return Promise.resolve(value ? "failed" : "done");
    return new Promise((resolve) => {
      const utterance = new window.SpeechSynthesisUtterance(value);
      const voices = speech.getVoices();
      const voice = (voiceId ? voices.find((one) => one.voiceURI === voiceId || one.name === voiceId) : undefined) ?? bestSystemVoice(voices, language);
      if (voice) utterance.voice = voice;
      if (voice?.lang) utterance.lang = voice.lang;
      else if (language) utterance.lang = language;
      utterance.rate = rate;
      let started = false;
      let guard: ReturnType<typeof setTimeout> | undefined;
      const done = (result: DeviceSpeakResult) => {
        if (!pendingWeb.delete(done)) return;
        clearTimeout(guard);
        utterance.onstart = utterance.onend = utterance.onerror = null;
        speaking.delete(utterance);
        resolve(result);
      };
      // an end that never comes must not hold a call in speaking forever
      const watchdog = (ms: number) => {
        clearTimeout(guard);
        guard = setTimeout(() => done(started ? "done" : "failed"), ms);
      };
      utterance.onstart = () => {
        started = true;
        watchdog(4_000 + (value.length / 12 / Math.max(0.5, rate)) * 1_000);
        onStart?.();
      };
      utterance.onend = () => done("done");
      utterance.onerror = (event) => done(event.error === "canceled" || event.error === "interrupted" ? "stopped" : "failed");
      pendingWeb.add(done);
      speaking.add(utterance);
      watchdog(6_000);
      try {
        // a paused queue (safari after a tab switch) never starts the next utterance
        if (speech.paused) speech.resume();
        speech.speak(utterance);
      } catch {
        done("failed");
      }
    });
  },
  stop() {
    for (const done of Array.from(pendingWeb)) done("stopped");
    synth()?.cancel();
  },
};

/** Safari speaks only once a tap has spoken: a silent utterance inside the tap that starts a call opens the way. */
export function primeDeviceVoice(): void {
  if (phoneVoice()?.voice) return;
  const speech = synth();
  if (!speech || speech.speaking || speech.pending) return;
  try {
    const utterance = new window.SpeechSynthesisUtterance(" ");
    utterance.volume = 0;
    speech.speak(utterance);
  } catch {
  }
}

/** The voice this device speaks with when the server can't: the phone app's own, else the page's. */
export function deviceSpeaker(): DeviceSpeaker | null {
  const phone = phoneVoice();
  if (phone?.voice) return phone.voice;
  // a phone app build without the native voice: its web view's speech is muted by the silent switch, so it waits
  if (phone) return null;
  return webVoiceAvailable() ? webSpeaker : null;
}

export function deviceVoiceAvailable(): boolean {
  return deviceSpeaker() !== null;
}

/** Renders again once the page's voice list has come, so a call offers the device voice only where there is one. */
export function useDeviceVoiceAvailable(): boolean {
  useSyncExternalStore(onDeviceVoiceChange, () => voiceList, () => voiceList);
  return deviceVoiceAvailable();
}
