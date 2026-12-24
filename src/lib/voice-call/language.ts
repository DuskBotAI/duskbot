import { dictationLocale } from "../voice-input/locale";

const TAG = /^[A-Za-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/;

/** "pt-br" as "pt-BR": speech services and voices name regions in upper case. */
const tag = (value: string | null | undefined): string | undefined => {
  const trimmed = value?.trim().replace(/_/g, "-");
  if (!trimmed || !TAG.test(trimmed)) return undefined;
  return trimmed.split("-").map((part, index) => index === 0 ? part.toLowerCase()
    : part.length === 2 ? part.toUpperCase()
      : part.length === 4 ? part[0]!.toUpperCase() + part.slice(1).toLowerCase()
        : part.toLowerCase()).join("-");
};

/** The bot's own call language, else Settings > Voice's language, else the app's language, else the computer's. */
export function callLanguage(where: { bot?: string; voiceInput?: string; app?: string | null; device?: string | null }): string {
  return tag(where.bot) ?? tag(where.voiceInput) ?? tag(where.app) ?? tag(where.device) ?? "en";
}

/** What a take-turns call's recognizer listens in, picked as dictation picks it: the bot's own call language, else
 * Settings > Voice's, else on a phone the app's in the phone's region; undefined leaves a computer's recognizer on the
 * languages set in its system settings. */
export function listenLocale(where: { bot?: string; voiceInput?: string; phone?: { app: string; devices: readonly string[] } }): string | undefined {
  return tag(where.bot) ?? tag(where.voiceInput) ?? (where.phone ? tag(dictationLocale(where.phone.app, where.phone.devices)) : undefined);
}

/** Moonshine base hears only English and Kokoro speaks through an English lexicon. */
export function builtInVoiceKnows(language: string | undefined): boolean {
  return !language || language.split("-")[0]!.toLowerCase() === "en";
}
