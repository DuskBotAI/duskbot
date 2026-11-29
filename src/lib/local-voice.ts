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

/** The page speaks with this computer's own voice: picked for a remote dusk bot, or because the window's server has no
 * voice that can speak (a dusk cloud, a Windows PC) and this computer has one, so nobody has to set one up first. */
export function localSystemVoiceActive(tts: HostVoice = hostVoice, voiceId?: string): boolean {
  if (localSystemVoicesAvailable() && remoteVoiceProvider() === "system") return true;
  return desktopSystemVoicesAvailable() && !hostSpeaks(tts, voiceId);
}

/** The most natural voice installed for a language: a Premium or Enhanced one when there is one, else the voice the
 * person chose in their system settings while it speaks that language. */
export function bestSystemVoice(voices: readonly SpeechSynthesisVoice[], language = globalThis.navigator?.language ?? "en-US"): SpeechSynthesisVoice | null {
  const base = language.split("-")[0]!.toLowerCase();
  const matching = voices.filter((voice) => voice.lang.toLowerCase().startsWith(base));
  const pool = matching.length ? matching : voices.filter((voice) => voice.lang.toLowerCase().startsWith("en"));
  const score = (voice: SpeechSynthesisVoice) =>
    (/premium/i.test(voice.name) ? 40 : 0) + (/enhanced/i.test(voice.name) ? 30 : 0) + (/siri/i.test(voice.name) ? 20 : 0)
    + (voice.default ? 8 : 0) + (voice.lang === language ? 5 : 0) + (voice.localService ? 2 : 0);
  return [...pool].sort((a, b) => score(b) - score(a))[0] ?? null;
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
