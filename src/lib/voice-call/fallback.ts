// What a call uses until the built-in voice's models are on this computer: the computer's own voice and recognizer.
// Neither goes through the page's echo canceller, so while they are in use the call takes turns.
import { bestSystemVoice, deviceSpeaker, deviceVoiceAvailable, speakableChunks } from "../device-voice";
import { callListener, callService, deviceListener, type CallListener } from "./hearing";

export { bestSystemVoice };

export function systemVoiceAvailable(): boolean {
  return deviceVoiceAvailable();
}

/** Says one sentence with the device's voice; resolves when it is done or stopped. */
export async function systemSpeak(text: string, { speed, signal, onStart, language }: { speed: number; signal: AbortSignal; onStart?: () => void; language?: string }): Promise<void> {
  const device = deviceSpeaker();
  if (!device || signal.aborted) return;
  const stop = () => device.stop();
  signal.addEventListener("abort", stop, { once: true });
  try {
    let first = true;
    for (const chunk of speakableChunks(text, language)) {
      if (signal.aborted) return;
      const result = await device.speak(chunk, { rate: speed, language, onStart: first ? onStart : undefined });
      first = false;
      if (result !== "done") return;
    }
  } finally {
    signal.removeEventListener("abort", stop);
  }
}

/** Whether this computer has a recognizer of its own the call can lean on. */
export function systemListenerAvailable(): boolean {
  return typeof callListener()?.speechStart === "function";
}

/** The computer's recognizer ends its own turn after this much quiet. */
export const SYSTEM_ENDPOINT_MS = 800;

/** The computer's recognizer, one turn at a time: it ends a turn after its own pause and hands over the words. */
export class SystemListener {
  private running = false;
  private bridge: CallListener | null = null;
  /** The recognizer could not run: the call waits for the built-in one. */
  failed = false;
  /** The picked speech service failed once: the rest of the call is heard by the device's own recognizer. */
  private serviceFailed = false;
  private offs: Array<() => void> = [];
  private readonly onSaid: (text: string) => void;
  private readonly language: string | undefined;
  private readonly vocabulary: string[];
  private readonly onFailed: (reason?: string, service?: string) => void;
  private readonly onLevel: (level: number) => void;
  private readonly onWords: (text: string) => void;

  constructor(onSaid: (text: string) => void, language?: string, vocabulary: string[] = [], onFailed: (reason?: string, service?: string) => void = () => {}, onLevel: (level: number) => void = () => {}, onWords: (text: string) => void = () => {}) {
    this.onSaid = onSaid;
    this.onLevel = onLevel;
    this.onWords = onWords;
    this.onFailed = onFailed;
    this.language = language;
    this.vocabulary = vocabulary;
  }

  get active(): boolean {
    return this.running;
  }

  start(): void {
    if (this.running || this.failed) return;
    const service = this.serviceFailed ? null : callService();
    const bridge = service?.bridge ?? deviceListener();
    if (!bridge?.speechStart) return;
    this.running = true;
    this.bridge = bridge;
    const fail = (reason?: string) => {
      this.running = false;
      this.release();
      if (service && deviceListener()?.speechStart) {
        this.serviceFailed = true;
        return this.start();
      }
      this.failed = true;
      this.onFailed(reason, service?.name);
    };
    this.offs = [
      bridge.onSpeechTranscript((line) => {
        if (!this.running || line.error || typeof line.text !== "string") return;
        const said = line.text.trim();
        if (line.partial !== false) {
          if (said) this.onWords(said);
          return;
        }
        if (said) this.onSaid(said);
      }),
      bridge.onSpeechEnd(({ code, reason }) => {
        if (!this.running) return;
        // A turn ended cleanly: listen for the next one. A failure (no permission, no recognizer) stays stopped.
        if (code) return fail(reason);
        this.running = false;
        this.release();
        this.start();
      }),
      ...(bridge.onSpeechLevel ? [bridge.onSpeechLevel((level) => { if (this.running) this.onLevel(level); })] : []),
    ];
    void bridge.speechStart({ endpointMs: SYSTEM_ENDPOINT_MS, ...(this.language ? { locale: this.language } : {}), ...(this.vocabulary.length ? { vocabulary: this.vocabulary } : {}) }).catch(() => fail());
  }

  /** Resolves once the recognizer has let go of the microphone. */
  async stop(): Promise<void> {
    if (!this.running) return;
    this.running = false;
    this.release();
    await this.bridge?.speechStop();
  }

  private release(): void {
    for (const off of this.offs.splice(0)) off();
  }
}
