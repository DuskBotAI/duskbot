// The desktop app's own speech-to-text models (server/routes/local-voice.ts): listed, downloaded when the person picks
// one, and asked to hear each piece of dictation. Nothing leaves the computer.
import { VoiceProviderError } from "../../../electron/voice-providers.mjs";

export type HearModelId = "parakeet-v3" | "moonshine-base";

export type HearState =
  | { phase: "missing" }
  | { phase: "downloading"; received: number; total: number }
  | { phase: "ready" }
  | { phase: "failed"; error: string };

export interface HearModel {
  id: HearModelId;
  bytes: number;
  /** "en", or the ISO 639-1 codes the model hears. */
  languages: "en" | string[];
  state: HearState;
}

export interface HearList {
  available: boolean;
  models: HearModel[];
}

type Fetch = typeof globalThis.fetch;

const phase = (value: unknown): HearState => {
  const state = value as Partial<{ phase: string; received: number; total: number; error: string }> | null;
  if (state?.phase === "ready") return { phase: "ready" };
  if (state?.phase === "downloading") return { phase: "downloading", received: Number(state.received) || 0, total: Number(state.total) || 0 };
  if (state?.phase === "failed") return { phase: "failed", error: String(state.error ?? "") };
  return { phase: "missing" };
};

export const isHearModel = (id: unknown): id is HearModelId => id === "parakeet-v3" || id === "moonshine-base";

export async function listHearModels(fetchImpl: Fetch = globalThis.fetch): Promise<HearList> {
  const res = await fetchImpl("/api/voice/local/hear");
  if (!res.ok) return { available: false, models: [] };
  const body = (await res.json().catch(() => ({}))) as { available?: unknown; models?: unknown };
  const models = Array.isArray(body.models)
    ? (body.models as HearModel[]).filter((model) => isHearModel(model?.id)).map((model) => ({
      id: model.id,
      bytes: Number(model.bytes) || 0,
      languages: Array.isArray(model.languages) ? model.languages.filter((code): code is string => typeof code === "string") : "en" as const,
      state: phase(model.state),
    }))
    : [];
  return { available: body.available === true, models };
}

export async function prepareHearModel(model: HearModelId, fetchImpl: Fetch = globalThis.fetch): Promise<HearState> {
  const res = await fetchImpl("/api/voice/local/hear/prepare", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ model }),
  });
  const body = (await res.json().catch(() => ({}))) as { state?: unknown; error?: string };
  if (!res.ok) throw new Error(body.error || `the download answered ${res.status}`);
  return phase(body.state);
}

export async function removeHearModel(model: HearModelId, fetchImpl: Fetch = globalThis.fetch): Promise<void> {
  const res = await fetchImpl(`/api/voice/local/hear/${model}`, { method: "DELETE" });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error || `removing the model answered ${res.status}`);
  }
}

/** Whether the model hears this language; unset follows the device and is taken as yes. */
export function hearsLanguage(model: Pick<HearModel, "languages">, language: string | undefined): boolean {
  const primary = language?.split(/[-_]/)[0]?.toLowerCase();
  if (!primary) return true;
  return model.languages === "en" ? primary === "en" : model.languages.includes(primary);
}

/** One piece of dictation (16 kHz mono WAV) heard by the chosen model. */
export function localTranscriber(model: HearModelId, language: string | undefined, fetchImpl: Fetch = globalThis.fetch) {
  const query = new URLSearchParams({ model });
  if (language) query.set("language", language);
  return async (wav: Uint8Array, signal: AbortSignal): Promise<string> => {
    let res: Response;
    try {
      res = await fetchImpl(`/api/voice/local/transcribe?${query}`, {
        method: "POST",
        headers: { "content-type": "audio/wav" },
        body: wav as unknown as BodyInit,
        signal,
      });
    } catch (error) {
      if ((error as Error)?.name === "AbortError") throw error;
      throw new VoiceProviderError("network", "This computer's speech model could not be reached.");
    }
    if (res.status === 409) throw new VoiceProviderError("not-set-up", "Download the speech model in Settings > Voice first.", 409);
    if (!res.ok) throw new VoiceProviderError("service", "This computer's speech model could not hear that.", res.status);
    const body = (await res.json().catch(() => ({}))) as { text?: unknown };
    return typeof body.text === "string" ? body.text.trim() : "";
  };
}
