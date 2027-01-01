import { createLocalVoiceRoutes, type HearModelInfo, type HearState } from "../routes/local-voice.ts";
import type { RouteHandler } from "../routes/table.ts";
import { isBuiltInVoice, ortInstalled, DEFAULT_VOICE } from "./engine.ts";
import { groupOf, MODEL_FILES, ModelStore, PARAKEET_FILES, PARAKEET_LANGUAGES, type DownloadState, type ModelFile } from "./models.ts";
import { onBattery, startPrefetch } from "./prefetch.ts";
import { createVoiceProcess, type VoiceProcess } from "./voice-process.ts";

const bytesOf = (files: readonly ModelFile[]) => files.reduce((sum, file) => sum + file.bytes, 0);
export const MOONSHINE_BYTES = bytesOf(MODEL_FILES.filter((file) => groupOf(file) === "hear"));
export const PARAKEET_BYTES = bytesOf(PARAKEET_FILES);

/** One hearing model's share of a store's state. Its files download first, so the first `total` bytes received are
 * its own. */
export function hearStateOf(status: DownloadState, ready: boolean, total: number): HearState {
  if (ready) return { phase: "ready" };
  if (status.phase === "downloading") return { phase: "downloading", received: Math.min(status.received, total), total };
  if (status.phase === "failed") return { phase: "failed", error: status.error };
  return { phase: "missing" };
}

export function localVoiceRoutes({ busy, prefetch, models = new ModelStore(), parakeet = new ModelStore({ dir: models.dir, files: PARAKEET_FILES }), engine = createVoiceProcess({ modelDir: models.dir, log: (line) => console.warn(line) }), installed = ortInstalled() }: {
  busy: () => boolean;
  /** Fetch the models in the background while the host is idle. */
  prefetch: boolean;
  models?: ModelStore;
  /** The multilingual hearing model, fetched only when someone picks it. */
  parakeet?: ModelStore;
  engine?: VoiceProcess;
  installed?: boolean;
}): RouteHandler {
  const halves = () => ({ hear: models.ready("hear"), speak: models.ready("speak") });
  const unavailable = () => {
    if (!installed) return `The built-in voice needs ONNX Runtime for ${process.platform}-${process.arch}, which is missing from this installation.`;
    if (!engine.usable()) return "The built-in voice is unavailable until dusk bot updates because its ONNX Runtime process crashed.";
    return null;
  };
  const problem = unavailable();
  if (problem && process.platform === "linux") console.warn(problem);
  if (!problem && prefetch && process.env.DUSK_VOICE_PREFETCH !== "0" && !process.env.VITEST) {
    startPrefetch({ models, busy, onBattery: () => onBattery(), warm: () => engine.warm(halves()) });
  }
  const hearModels = (): HearModelInfo[] => [
    { id: "moonshine-base", bytes: MOONSHINE_BYTES, languages: "en", state: hearStateOf(models.status(), models.ready("hear"), MOONSHINE_BYTES) },
    { id: "parakeet-v3", bytes: PARAKEET_BYTES, languages: PARAKEET_LANGUAGES, state: hearStateOf(parakeet.status(), parakeet.ready("hear"), PARAKEET_BYTES) },
  ];
  return createLocalVoiceRoutes({
    unavailable,
    status: () => models.status(),
    prepare: async () => {
      await engine.warm(halves());
      await models.ensure();
      await engine.warm({ hear: true, speak: true });
    },
    speak: (text, voice, speed) => engine.speak(text, isBuiltInVoice(voice) ? voice : DEFAULT_VOICE, speed),
    transcribe: (samples, model) => engine.transcribe(samples, model),
    hearModels,
    prepareHear: async (model) => {
      await (model === "parakeet-v3" ? parakeet : models).ensure();
      await engine.warmHear(model);
    },
    removeHear: async (model) => {
      if (model !== "parakeet-v3") return;
      await engine.unload(model);
      parakeet.remove();
    },
  });
}
