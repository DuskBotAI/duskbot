import { speechBridge } from "../speech";
import type { VoiceBridge, VoiceStartOptions } from "../voice-input/bridge";
import { voiceKeysNow } from "../voice-input/keys";
import { voicePrefs } from "../voice-input/prefs";
import { currentEngine, voiceBridgeFor } from "../voice-input/select";

export type CallListener = Pick<VoiceBridge, "speechStart" | "speechStop" | "onSpeechTranscript" | "onSpeechEnd"> & Partial<VoiceBridge>;

/** The level `levelOf` gives a frame at 0.015 rms, the loudness the services' own piece cutter counts as speech. */
export const SPEECH_LEVEL = 0.3;

const endpointed = new WeakMap<VoiceBridge, VoiceBridge>();

/** A speech service ends a session only when told to: this ends the turn once something was heard and the voice has
 * been quiet for `endpointMs`, as the computer's own recognizers do. */
export function withEndpoint(inner: VoiceBridge, now: () => number = () => Date.now()): VoiceBridge {
  const known = endpointed.get(inner);
  if (known) return known;
  let turn: { endpointMs: number; heard: boolean; lastLoud: number; finishing: boolean } | null = null;
  const check = () => {
    if (!turn || turn.finishing || !turn.heard || now() - turn.lastLoud < turn.endpointMs) return;
    turn.finishing = true;
    void (inner.speechFinish ? inner.speechFinish() : inner.speechStop()).catch(() => {});
  };
  inner.onSpeechLevel?.((level) => {
    if (!turn) return;
    if (level >= SPEECH_LEVEL) turn.lastLoud = now();
    check();
  });
  inner.onSpeechTranscript((line) => {
    if (!turn || line.error || typeof line.text !== "string" || !line.text.trim()) return;
    turn.heard = true;
    check();
  });
  inner.onSpeechEnd(() => {
    turn = null;
  });
  const bridge: VoiceBridge = {
    speechStart(options?: VoiceStartOptions) {
      const { endpointMs, ...rest } = options ?? {};
      turn = endpointMs && endpointMs > 0 ? { endpointMs, heard: false, lastLoud: now(), finishing: false } : null;
      return inner.speechStart(rest);
    },
    speechStop() {
      turn = null;
      return inner.speechStop();
    },
    ...(inner.speechFinish ? { speechFinish: () => inner.speechFinish!() } : {}),
    onSpeechTranscript: (cb) => inner.onSpeechTranscript(cb),
    onSpeechEnd: (cb) => inner.onSpeechEnd(cb),
    ...(inner.onSpeechLevel ? { onSpeechLevel: (cb: (level: number) => void) => inner.onSpeechLevel!(cb) } : {}),
  };
  endpointed.set(inner, bridge);
  return bridge;
}

/** The speech service picked in Settings > Voice when it is set up here, else the device's own recognizer. */
export function callListener(): CallListener | null {
  const prefs = voicePrefs();
  const engine = currentEngine(prefs, voiceKeysNow());
  if (engine.kind === "provider") {
    const service = voiceBridgeFor(engine, prefs);
    if (service) return withEndpoint(service);
  }
  return (speechBridge() as CallListener | undefined) ?? null;
}
