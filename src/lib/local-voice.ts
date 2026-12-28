import { bestSystemVoice, deviceVoiceAvailable } from "./device-voice";
import type { ConfigStatus } from "@/state/store";

export { bestSystemVoice };

export type RemoteVoiceProvider = "host" | "system";

type Preferences = {
  provider?: RemoteVoiceProvider;
  voices?: Record<string, string>;
};

const STORAGE_KEY = "duskbot.remote-voice.v1";

function storage(): Storage | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

function read(): Preferences {
  try {
    const value = storage()?.getItem(STORAGE_KEY);
    if (!value) return {};
    const parsed = JSON.parse(value) as Preferences;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function write(next: Preferences): void {
  try {
    storage()?.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
  }
}

/** The page runs in the desktop app on a Mac or a Windows PC, so it can speak with that computer's own voices. */
export function desktopSystemVoicesAvailable(): boolean {
  if (typeof window === "undefined") return false;
  const platform = window.duskDesktop?.platform;
  return (
    (platform === "darwin" || platform === "win32") &&
    typeof window.speechSynthesis !== "undefined" &&
    typeof window.SpeechSynthesisUtterance !== "undefined"
  );
}

/** A Mac showing another computer's dusk bot: the person can pick which side's voice speaks. */
export function localSystemVoicesAvailable(): boolean {
  return (
    typeof window !== "undefined" &&
    window.duskDesktop?.remoteClient?.active === true &&
    window.duskDesktop?.platform === "darwin" &&
    desktopSystemVoicesAvailable()
  );
}

type HostVoice = { configured?: boolean; ready?: boolean; standIn?: "system" } | undefined;

/** True when the bots' server cannot speak at all: no key for its voice service, and no computer voice standing in. */
export function botsHaveNoVoice(tts: ConfigStatus["tts"]): tts is NonNullable<ConfigStatus["tts"]> {
  return Boolean(tts && !tts.configured && !tts.included && !tts.standIn);
}

let hostVoice: HostVoice;

/** The window's server's voice status, as its config reports it. */
export function noteHostVoice(tts: HostVoice): void {
  hostVoice = tts;
}

/** Whether the window's server can speak for a bot: with a voice of its own, or the computer's standing in for a provider
 * not set up yet. Taken as yes until the server has said. */
export function hostSpeaks(tts: HostVoice, voiceId?: string): boolean {
  if (!tts) return true;
  if (tts.standIn === "system") return true;
  return tts.configured === true && (tts.ready === true || Boolean(voiceId));
}

export function remoteVoiceProvider(): RemoteVoiceProvider {
  const provider = read().provider;
  return provider === "host" ? "host" : "system";
}

export function setRemoteVoiceProvider(provider: RemoteVoiceProvider): void {
  write({ ...read(), provider });
}

export function remoteSystemVoice(botId?: string): string {
  if (!botId) return "";
  return read().voices?.[botId] ?? "";
}

export function setRemoteSystemVoice(botId: string, voiceId: string): void {
  const current = read();
  write({
    ...current,
    voices: {
      ...current.voices,
      [botId]: voiceId,
    },
  });
}

/** The device speaks with its own voice: picked for a remote dusk bot, or because the window's server has no voice that
 * can speak (a dusk cloud, a Windows PC) and this device has one (the desktop app, the phone app, a browser), so nobody
 * has to set one up first. */
export function localSystemVoiceActive(tts: HostVoice = hostVoice, voiceId?: string): boolean {
  if (localSystemVoicesAvailable() && remoteVoiceProvider() === "system") return true;
  return !hostSpeaks(tts, voiceId) && deviceVoiceAvailable();
}

export type LocalSystemVoice = {
  id: string;
  label: string;
  description?: string;
};

export function listLocalSystemVoices(): LocalSystemVoice[] {
  if (!localSystemVoicesAvailable()) return [];
  return window.speechSynthesis.getVoices().map((voice) => ({
    id: voice.voiceURI,
    label: voice.name,
    description: voice.lang || undefined,
  }));
}

/** The picked voice while it is installed, else the best one for the language. */
export function resolveLocalSystemVoice(voiceId: string, language?: string): SpeechSynthesisVoice | null {
  if (!desktopSystemVoicesAvailable()) return null;
  const voices = window.speechSynthesis.getVoices();
  return (voiceId ? voices.find((voice) => voice.voiceURI === voiceId || voice.name === voiceId) : undefined) ?? bestSystemVoice(voices, language);
}
