import { VOICE_PROVIDER_INFO, type VoiceProvider } from "../../../electron/voice-catalog.mjs";
import { speechBridge } from "../speech";
import type { VoiceBridge, VoiceStartOptions } from "../voice-input/bridge";
import { phoneVoice } from "../voice-input/device";
import { voiceKeysNow } from "../voice-input/keys";
import { voicePrefs, type VoicePrefs } from "../voice-input/prefs";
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

/** The desktop app streams to ElevenLabs realtime when it is switched on; the phone always sends pieces. */
function streams(provider: VoiceProvider, prefs: VoicePrefs): boolean {
  return VOICE_PROVIDER_INFO[provider].realtime && prefs.realtime && !phoneVoice();
}

/** The speech service picked in Settings > Voice when it is set up here and hears one utterance at a time. A realtime
 * stream is left out: it would be paid for every second a call listens, silence included. */
export function callService(): { name: string; bridge: CallListener } | null {
  const prefs = voicePrefs();
  const engine = currentEngine(prefs, voiceKeysNow());
  if (engine.kind !== "provider" || streams(engine.provider, prefs)) return null;
  const service = voiceBridgeFor(engine, prefs);
  return service ? { name: VOICE_PROVIDER_INFO[engine.provider].name, bridge: withEndpoint(service) } : null;
}

export function deviceListener(): CallListener | null {
  return (speechBridge() as CallListener | undefined) ?? null;
}

/** The picked speech service when a call can use it, else the device's own recognizer. */
export function callListener(): CallListener | null {
  return callService()?.bridge ?? deviceListener();
}
