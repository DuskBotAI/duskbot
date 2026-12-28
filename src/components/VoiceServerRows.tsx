// Settings > Voice rows that belong to the server the bots run on, not this device: what a call says while a bot
// works, and whether the bots have a voice at all.
import { useEffect, useId, useState } from "react";
import { ExternalLink } from "../icons";
import { SPOKEN_PROGRESS, spokenProgressOf } from "../../shared/spoken-progress";
import { openExternalLink } from "@/lib/app-links";
import { t } from "@/lib/i18n";
import { friendlyError } from "@/lib/plain-error";
import { putConfig } from "@/lib/sealed-send";
import { api, useStore, type ConfigStatus } from "@/state/store";
import { askConfirm } from "./ConfirmDialog";
import { keyEntry, type KeyId } from "./keys/key-catalog";
import { saveKey } from "./keys/key-save";
import { SettingRow } from "./SettingsPrimitives";
import { SettingsSelect } from "./SettingsSelect";

type VoiceStatus = NonNullable<ConfigStatus["tts"]>;
type VoiceService = NonNullable<VoiceStatus["provider"]>;

const VOICE_KEYS: Partial<Record<VoiceService, KeyId>> = {
  elevenlabs: "elevenlabs", fish: "fishAudio", gemini: "geminiTts", deepgram: "deepgram", cartesia: "cartesia", openai: "openai", xai: "xai",
};
const PICKABLE: readonly VoiceService[] = ["elevenlabs", "gemini", "fish", "deepgram", "cartesia"];

function serviceName(service: VoiceService): string {
  if (service === "system") return t("settings.voice.botVoice.system");
  if (service === "chatterbox") return t("voice.chatterboxLocal");
  return service === "xai" ? t("voice.grok.label") : keyEntry(VOICE_KEYS[service]!).name;
}

/** The voice services this server takes a key for: ElevenLabs always, the others when its status reports their key. */
export function offeredVoices(config: ConfigStatus): VoiceService[] {
  return PICKABLE.filter((service) => service === "elevenlabs" || Object.hasOwn(config.savedKeys ?? {}, keyEntry(VOICE_KEYS[service]!).target!.slot!));
}

/** True when the bots' server cannot speak at all: no key for its voice service, and no computer voice standing in. */
export function botsHaveNoVoice(tts: ConfigStatus["tts"]): boolean {
  return Boolean(tts && !tts.configured && !tts.included && !tts.standIn);
}

/** The key that gives the bots a voice: the one the picked service needs, else ElevenLabs, and the service the server
 * then switches to when it uses another. */
export function botVoiceKey(tts: VoiceStatus, picked?: VoiceService): { id: KeyId; switchTo?: VoiceService } {
  const current = tts.provider ?? "elevenlabs";
  const service = picked ?? (VOICE_KEYS[current] ? current : "elevenlabs");
  return { id: VOICE_KEYS[service]!, ...(service === current ? {} : { switchTo: service }) };
}

export function SpokenProgressRow() {
  const { state, dispatch } = useStore();
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState("");
  const stored = state.config?.spokenProgress;
  const saved = spokenProgressOf(stored);
  useEffect(() => { if (pending === saved) setPending(null); }, [pending, saved]);
  // an older server keeps no such setting, and its calls speak the human lines
  if (stored === undefined) return null;
  const save = async (value: string) => {
    setPending(spokenProgressOf(value));
    setError("");
    try {
      const config: ConfigStatus = await api("/api/config", { method: "PATCH", body: JSON.stringify({ spokenProgress: spokenProgressOf(value) }) });
      dispatch({ type: "configStatus", config });
    } catch (cause) {
      setPending(null);
      setError(friendlyError(cause, t("settings.voice.progressFailed")));
    }
  };
  return (
    <SettingRow title={t("settings.voice.progress")} subtitle={t("settings.voice.progressHint")} message={error ? <p role="alert" className="text-danger">{error}</p> : null}>
      <SettingsSelect
        data-settings-select="voice-spoken-progress"
        aria-label={t("settings.voice.progress")}
        value={pending ?? saved}
        options={SPOKEN_PROGRESS.map((mode) => ({ value: mode, label: t(`settings.voice.progress.${mode}`) }))}
        onChange={(event) => void save(event.target.value)}
      />
    </SettingRow>
  );
}

const INPUT = "h-[30px] min-w-[min(100%,12rem)] flex-1 rounded-lg border border-transparent bg-ink/[0.07] px-2.5 font-mono text-[12px] leading-[18px] text-ink outline-none placeholder:font-sans placeholder:text-ink-tertiary hover:bg-ink/[0.09] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus disabled:opacity-60";
const LINK = "inline-flex cursor-pointer items-center gap-1 self-start rounded text-[12px] leading-4 font-medium text-accent-text hover:underline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus";

/** The voice service of the bots' server: which one speaks, its key, and a plain word when the bots have no voice. */
export function BotVoiceRow() {
  const { state, dispatch } = useStore();
  const id = useId();
  const config = state.config;
  const tts = config?.tts;
  // the service whose key field is open
  const [picked, setPicked] = useState<VoiceService | null>(null);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  if (!config || !tts) return null;
  const missing = botsHaveNoVoice(tts);
  const offered = offeredVoices(config);
  if (!missing && offered.length === 1) return null;

  const current = tts.provider ?? "elevenlabs";
  const base = (missing && botVoiceKey(tts).switchTo) || current;
  const shown = picked ?? base;
  const need = botVoiceKey(tts, picked ?? undefined);
  const entry = keyEntry(need.id);
  const target = entry.target!;
  const services = offered.includes(base) ? offered : [base, ...offered];
  const included = shown === "elevenlabs" && tts.included === true;
  const saved = offered.includes(shown) && target.saved(config).configured;

  const open = (service: VoiceService | null) => {
    setPicked(service);
    setDraft("");
    setProblem(null);
  };
  const send = async (request: () => Promise<ConfigStatus>, failed: "settings.voice.keyFailed" | "settings.voice.botVoice.switchFailed") => {
    if (busy) return;
    setBusy(true);
    setProblem(null);
    try {
      dispatch({ type: "configStatus", config: await request() });
      open(null);
    } catch (cause) {
      setProblem(t(failed, { reason: friendlyError(cause) }));
    } finally {
      setBusy(false);
    }
  };
  const pick = (service: VoiceService) => {
    if (service === current && !missing) return open(null);
    // a cloud's included ElevenLabs voice shows in the status only while ElevenLabs is the service in use
    const ready = keyEntry(VOICE_KEYS[service]!).target!.saved(config).configured || (service === "elevenlabs" && config.cloudHome === true);
    if (service !== current && ready) return void send(() => putConfig({ tts: { provider: service } }), "settings.voice.botVoice.switchFailed");
    open(service);
  };
  const commit = () => {
    const value = draft.trim();
    if (!value) return;
    void send(async () => {
      const status = await saveKey(target, value, false);
      return need.switchTo ? putConfig({ tts: { provider: need.switchTo } }) : status;
    }, "settings.voice.keyFailed");
  };
  const remove = async () => {
    if (!(await askConfirm({ title: t("keys.row.removeTitle", { label: t(entry.labelKey) }), body: t("keys.row.removeBody"), confirmLabel: t("keys.row.remove") }))) return;
    void send(() => saveKey(target, "", false), "settings.voice.keyFailed");
  };

  const hint = missing ? t("settings.voice.botVoice.body")
    : included ? t("keys.includedWithCloudPro")
      : saved ? t("settings.voice.botVoice.keyReady", { service: entry.name })
        : tts.standIn && !picked && offered.includes(shown) ? t("settings.voice.botVoice.standIn", { service: entry.name })
          : t("settings.voice.botVoice.hint");
  return (
    <div data-bot-voice={shown} data-bot-voice-missing={missing ? "" : undefined} role={missing ? "alert" : undefined} className="flex flex-col gap-1.5">
      <SettingRow title={missing ? t("settings.voice.botVoice.title") : t("settings.voice.botVoice.service")} subtitle={hint}>
        <span className="flex flex-wrap items-center justify-end gap-1.5">
          {offered.length > 1 && (
            <SettingsSelect
              data-settings-select="voice-bot-service"
              aria-label={t("settings.voice.botVoice.service")}
              value={shown}
              disabled={busy}
              options={services.map((service) => ({ value: service, label: serviceName(service) }))}
              onChange={(event) => pick(event.target.value as VoiceService)}
            />
          )}
          {!picked && !included && (missing || offered.includes(shown)) && (
            <button type="button" data-bot-voice-fix="" className={`ui-button ${missing ? "ui-button-primary" : ""}`} disabled={busy} onClick={() => open(shown)}>
              {saved ? t("settings.voice.keyChange") : t("settings.voice.botVoice.fix")}
            </button>
          )}
        </span>
      </SettingRow>
      {picked && (
        <div className="flex flex-col gap-1.5 rounded-lg px-2 py-1.5">
          <label htmlFor={`${id}-key`} className="text-[13px] leading-[18px] tracking-[0.015em] text-ink">{t("settings.voice.botVoice.key", { service: entry.name })}</label>
          <form className="flex flex-wrap items-center gap-2" onSubmit={(event) => { event.preventDefault(); commit(); }}>
            <input
              key={picked}
              id={`${id}-key`}
              type="password"
              dir="ltr"
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              autoFocus
              value={draft}
              disabled={busy}
              placeholder={target.placeholderKey ? t(target.placeholderKey) : target.placeholder}
              onChange={(event) => { setDraft(event.target.value); setProblem(null); }}
              onKeyDown={(event) => {
                if (event.key === "Escape") {
                  event.preventDefault();
                  event.stopPropagation();
                  open(null);
                }
              }}
              className={INPUT}
            />
            <span className="flex shrink-0 items-center gap-2">
              <button type="submit" data-bot-voice-save="" className="ui-button ui-button-primary" disabled={!draft.trim() || busy}>{t("settings.voice.save")}</button>
              <button type="button" className="ui-button" onClick={() => open(null)}>{t("settings.voice.cancel")}</button>
              {saved && <button type="button" data-bot-voice-remove="" className="ui-button" disabled={busy} onClick={() => void remove()}>{t("settings.voice.keyRemove")}</button>}
            </span>
          </form>
          {target.href && (
            <button type="button" className={LINK} onClick={() => void openExternalLink(target.href!)}>
              {t("settings.voice.getKey")}
              <ExternalLink size={11} aria-hidden="true" />
            </button>
          )}
        </div>
      )}
      {problem && <p role="alert" className="px-2 text-[12px] leading-4 text-danger">{problem}</p>}
    </div>
  );
}
