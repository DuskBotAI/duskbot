// The voice input choices that follow the person travel in the bots' server config (`voiceInput`), which every client
// of that server reads, phones included; the last change wins.
import { api } from "@/state/api";
import type { SyncedVoiceInput } from "../../../shared/voice-input-sync";
import { adoptSyncedVoicePrefs, DEFAULT_VOICE_PREFS, sameVoiceChoices, subscribe, syncedVoicePrefs, voicePrefs } from "./prefs";

const PUSH_MS = 400;

/** undefined: not known yet, or an older server that keeps none. */
let server: SyncedVoiceInput | null | undefined;
let worn: SyncedVoiceInput | null = null;
let listening = false;
let soon: ReturnType<typeof setTimeout> | undefined;

/** The server's shared choices, from each config status this client gets. */
export function noteServerVoiceInput(value: SyncedVoiceInput | null | undefined): void {
  server = value;
  if (value !== undefined && !listening) {
    listening = true;
    subscribe(reconcile);
  }
  reconcile();
}

function reconcile(): void {
  if (server === undefined) return;
  const here = syncedVoicePrefs(voicePrefs());
  const unchosen = sameVoiceChoices(here, syncedVoicePrefs(DEFAULT_VOICE_PREFS));
  if (server) {
    const newer = server.at > here.at || (server.at === here.at && unchosen && !sameVoiceChoices(server, here));
    if (newer && worn !== server) {
      worn = server;
      adoptSyncedVoicePrefs(server);
      return;
    }
    if (here.at <= server.at) return;
  } else if (unchosen) return;
  // a device's choices from before they were shared go up as they are, and a stamp of 0 never outranks a real change
  clearTimeout(soon);
  soon = setTimeout(() => void push(), PUSH_MS);
}

async function push(): Promise<void> {
  const voiceInput = syncedVoicePrefs(voicePrefs());
  try {
    await api("/api/config", { method: "PATCH", background: true, body: JSON.stringify({ voiceInput }) });
    server = voiceInput;
  } catch (error) {
    console.warn("voice input: choices not shared", error);
  }
}
