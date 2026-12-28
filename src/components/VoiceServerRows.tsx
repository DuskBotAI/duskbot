// Settings > Voice rows that belong to the server the bots run on, not this device: what a call says while a bot
// works, and whether the bots have a voice at all.
import { useEffect, useId, useState } from "react";
import { ExternalLink } from "../icons";
import { SPOKEN_PROGRESS, spokenProgressOf } from "../../shared/spoken-progress";
import { openExternalLink } from "@/lib/app-links";
import { t } from "@/lib/i18n";
import { friendlyError } from "@/lib/plain-error";
import { putConfig } from "@/lib/sealed-send";
import { useLocalVoiceStatus } from "@/lib/voice-call/availability";
import { api, useStore, type ConfigStatus } from "@/state/store";
import { keyEntry, type KeyId } from "./keys/key-catalog";
import { saveKey } from "./keys/key-save";
import { SettingRow } from "./SettingsPrimitives";
import { SettingsSelect } from "./SettingsSelect";

type VoiceStatus = NonNullable<ConfigStatus["tts"]>;

const VOICE_KEYS: Partial<Record<NonNullable<VoiceStatus["provider"]>, KeyId>> = {
  elevenlabs: "elevenlabs", fish: "fishAudio", gemini: "geminiTts", deepgram: "deepgram", cartesia: "cartesia", openai: "openai", xai: "xai",
};

/** True when the bots' server cannot speak at all: no key for its voice service, and no computer voice standing in. */
export function botsHaveNoVoice(tts: ConfigStatus["tts"]): tts is VoiceStatus {
  return Boolean(tts && !tts.configured && !tts.included && !tts.standIn);
}

/** The key that gives the bots a voice: the one their service needs, else ElevenLabs, which the server then switches to. */
export function botVoiceKey(tts: VoiceStatus): { id: KeyId; switchTo?: "elevenlabs" } {
  const id = tts.provider ? VOICE_KEYS[tts.provider] : "elevenlabs";
  return id ? { id } : { id: "elevenlabs", switchTo: "elevenlabs" };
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

/** Says plainly when the bots' server has no voice, and takes the key right here, saved on that server. */
export function BotVoiceNotice() {
  const { state, dispatch } = useStore();
  const id = useId();
  const tts = state.config?.tts;
  const builtIn = useLocalVoiceStatus();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  if (!botsHaveNoVoice(tts) || builtIn?.available) return null;
  const need = botVoiceKey(tts);
  const entry = keyEntry(need.id);
  const target = entry.target!;

  const commit = async () => {
    const value = draft.trim();
    if (!value || busy) return;
    setBusy(true);
    setProblem(null);
    try {
      let config = await saveKey(target, value, false);
      if (need.switchTo) config = await putConfig({ tts: { provider: need.switchTo } });
      dispatch({ type: "configStatus", config });
      setDraft("");
      setOpen(false);
    } catch (cause) {
      setProblem(t("settings.voice.keyFailed", { reason: friendlyError(cause) }));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div data-bot-voice-missing="" role="alert" className="flex flex-col gap-1.5">
      <SettingRow title={t("settings.voice.botVoice.title")} subtitle={builtIn?.reason ?? t("settings.voice.botVoice.body")}>
        {!open && <button type="button" data-bot-voice-fix="" className="ui-button ui-button-primary" onClick={() => setOpen(true)}>{t("settings.voice.botVoice.fix")}</button>}
      </SettingRow>
      {open && (
        <div className="flex flex-col gap-1.5 rounded-lg px-2 py-1.5">
          <label htmlFor={`${id}-key`} className="text-[13px] leading-[18px] tracking-[0.015em] text-ink">{t("settings.voice.botVoice.key", { service: entry.name })}</label>
          <form className="flex flex-wrap items-center gap-2" onSubmit={(event) => { event.preventDefault(); void commit(); }}>
            <input
              id={`${id}-key`}
              type="password"
              dir="ltr"
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              autoFocus
              value={draft}
              disabled={busy}
              placeholder={target.placeholder || t("settings.voice.keyPlaceholder")}
              onChange={(event) => { setDraft(event.target.value); setProblem(null); }}
              onKeyDown={(event) => {
                if (event.key === "Escape") {
                  event.preventDefault();
                  event.stopPropagation();
                  setOpen(false);
                  setDraft("");
                }
              }}
              className={INPUT}
            />
            <span className="flex shrink-0 items-center gap-2">
              <button type="submit" data-bot-voice-save="" className="ui-button ui-button-primary" disabled={!draft.trim() || busy}>{t("settings.voice.save")}</button>
              <button type="button" className="ui-button" onClick={() => { setOpen(false); setDraft(""); setProblem(null); }}>{t("settings.voice.cancel")}</button>
            </span>
          </form>
          {target.href && (
            <button type="button" className={LINK} onClick={() => void openExternalLink(target.href!)}>
              {t("settings.voice.getKey")}
              <ExternalLink size={11} aria-hidden="true" />
            </button>
          )}
          {problem && <p role="alert" className="text-[12px] leading-4 text-danger">{problem}</p>}
        </div>
      )}
    </div>
  );
}
