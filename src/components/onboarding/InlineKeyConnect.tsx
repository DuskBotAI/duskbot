import { useState } from "react";
import { Check, Loader2 } from "../../icons";
import { cn } from "@/lib/cn";
import { t } from "@/lib/i18n";
import { friendlyError } from "@/lib/plain-error";
import { connectProvider, listModels } from "@/lib/model-providers";
import { api, useStore, type InstanceInfo } from "@/state/store";
import { keyCheckView, type KeyCheckView } from "../keys/key-check-view";
import { KeyCheckNote } from "../keys/KeyCheckNote";
import { cleanKey } from "../keys/key-save";

export interface InlineKeyProvider {
  id: string;
  label: string;
  placeholder: string;
  keyUrl: string;
}

export const INLINE_KEY_PROVIDERS: readonly InlineKeyProvider[] = [
  { id: "openai", label: "OpenAI", placeholder: "sk-…", keyUrl: "https://platform.openai.com/api-keys" },
  { id: "anthropic", label: "Anthropic", placeholder: "sk-ant-…", keyUrl: "https://console.anthropic.com/settings/keys" },
  { id: "google", label: "Gemini", placeholder: "AIza…", keyUrl: "https://aistudio.google.com/apikey" },
  { id: "xai", label: "xAI", placeholder: "xai-…", keyUrl: "https://console.x.ai" },
  { id: "openrouter", label: "OpenRouter", placeholder: "sk-or-…", keyUrl: "https://openrouter.ai/keys" },
];

/** Inline API key connect with live validation: tests the key against the provider before saving, shows a green check
 * or plain-language error, then marks the connected instance as chosen via PATCH /api/instances/:id { chosen: true }. */
export function InlineKeyConnect({
  onConnected,
  onMore,
}: {
  onConnected?: (instanceId: string) => void;
  onMore?: () => void;
}) {
  const { dispatch, refreshInstances } = useStore();
  const [providerId, setProviderId] = useState(INLINE_KEY_PROVIDERS[0]!.id);
  const [key, setKey] = useState("");
  const [check, setCheck] = useState<KeyCheckView | "checking" | null>(null);
  const [connectedName, setConnectedName] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const provider = INLINE_KEY_PROVIDERS.find((item) => item.id === providerId) ?? INLINE_KEY_PROVIDERS[0]!;
  const ready = key.trim().length > 0 && !busy && check !== "checking";

  const validate = async (candidateKey = key): Promise<KeyCheckView | null> => {
    const trimmed = candidateKey.trim();
    if (!trimmed) return null;
    setCheck("checking");
    setError(null);
    setConnectedName(null);
    try {
      const answer = await listModels(provider.id, {}, trimmed);
      const view = keyCheckView(answer, provider.label);
      setCheck(view);
      return view;
    } catch (cause) {
      setCheck(null);
      setError(friendlyError(cause, t("models.check.unexpected")));
      return null;
    }
  };

  const connect = async (candidateKey = key, anyway = false) => {
    const trimmed = candidateKey.trim();
    if (!trimmed || busy || check === "checking") return;
    let view = check;
    if (!(anyway && view?.confirm)) {
      view = await validate(trimmed);
      if (!view || view.blocks || view.confirm) return;
    }
    setBusy(true);
    setError(null);
    try {
      const answer = await connectProvider(provider.id, {}, trimmed, []);
      if (answer.instanceId) {
        await api(`/api/instances/${encodeURIComponent(answer.instanceId)}`, {
          method: "PATCH",
          body: JSON.stringify({ chosen: true }),
          signal: AbortSignal.timeout(10_000),
        }).catch(() => {});
      }
      if (Array.isArray(answer.instances)) {
        dispatch({ type: "instances", instances: answer.instances as InstanceInfo[] });
      }
      await Promise.resolve(refreshInstances?.()).catch(() => {});
      setConnectedName(answer.displayName ?? provider.label);
      setKey("");
      onConnected?.(answer.instanceId);
    } catch (cause) {
      setError(friendlyError(cause, t("models.connect.failed")));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      data-inline-key-connect=""
      className="mt-4 w-full rounded-[20px] bg-ink/[0.035] p-4 text-start"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="m-0 text-[13px] font-medium leading-[18px] text-ink">
          {t("funnel.ai.inlineKeyTitle")}
        </p>
        <a
          href={provider.keyUrl}
          target="_blank"
          rel="noreferrer"
          className="text-[12px] leading-4 text-ink-secondary underline-offset-2 hover:text-ink hover:underline"
        >
          {t("models.connect.getKey")}
        </a>
      </div>

      <div role="radiogroup" aria-label={t("funnel.ai.inlineKeyProvider")} className="mt-2.5 flex flex-wrap gap-1.5">
        {INLINE_KEY_PROVIDERS.map((item) => {
          const active = item.id === provider.id;
          return (
            <button
              key={item.id}
              type="button"
              role="radio"
              aria-checked={active}
              data-inline-key-provider={item.id}
              onClick={() => {
                setProviderId(item.id);
                setCheck(null);
                setError(null);
                setConnectedName(null);
              }}
              className={cn(
                "rounded-full px-3 py-1 text-[12px] leading-4 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus motion-reduce:transition-none",
                active ? "bg-ink text-app font-medium" : "bg-app text-ink-secondary hover:text-ink",
              )}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
        <input
          type="password"
          data-inline-key-input=""
          aria-label={t("models.connect.key")}
          value={key}
          onChange={(event) => {
            setKey(event.target.value);
            setCheck(null);
            setError(null);
            setConnectedName(null);
          }}
          onPaste={(event) => {
            const pasted = cleanKey(event.clipboardData.getData("text"));
            if (!pasted) return;
            event.preventDefault();
            setKey(pasted);
            void validate(pasted);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter" && ready) {
              event.preventDefault();
              void connect();
            }
          }}
          placeholder={provider.placeholder}
          spellCheck={false}
          autoComplete="off"
          className="h-10 min-w-0 flex-1 rounded-full border border-ink/12 bg-app px-4 font-mono text-[13px] text-ink placeholder:font-sans placeholder:text-ink-tertiary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        />
        <button
          type="button"
          data-inline-key-submit=""
          disabled={!ready}
          onClick={() => void connect()}
          className="ui-button ui-button-pill ui-button-primary h-10 shrink-0 px-4 text-[13px] disabled:opacity-45"
        >
          {busy ? t("models.connect.saving") : check === "checking" ? t("models.connect.checking") : t("funnel.ai.inlineKeyConnect")}
        </button>
      </div>

      {check === "checking" && (
        <p role="status" data-inline-key-status="checking" className="mb-0 mt-2.5 flex items-center gap-1.5 text-[12px] leading-4 text-ink-secondary">
          <Loader2 size={13} aria-hidden="true" className="shrink-0 animate-spin motion-reduce:animate-none" />
          {t("models.connect.checking")}
        </p>
      )}

      {connectedName && (
        <p role="status" data-inline-key-status="connected" className="mb-0 mt-2.5 flex items-center gap-1.5 text-[13px] leading-[18px] text-success">
          <Check size={14} strokeWidth={2.5} aria-hidden="true" className="shrink-0" />
          {t("funnel.ai.inlineKeyConnected", { name: connectedName })}
        </p>
      )}

      {!connectedName && check && check !== "checking" && (
        <div data-inline-key-status={check.tone === "ok" ? "ok" : "failed"} className="mt-2.5">
          {check.tone === "ok" ? (
            <p role="status" className="m-0 flex items-center gap-1.5 text-[13px] leading-[18px] text-success">
              <Check size={14} strokeWidth={2.5} aria-hidden="true" className="shrink-0" />
              <span>{check.title} — {check.line}</span>
            </p>
          ) : (
            <KeyCheckNote
              view={check}
              keyHref={provider.keyUrl}
              busy={busy}
              saveAnywayLabel={t("models.connect.anyway")}
              onSaveAnyway={() => void connect(key, true)}
            />
          )}
        </div>
      )}

      {error && (
        <p role="alert" data-inline-key-status="failed" className="mb-0 mt-2.5 text-[12px] leading-4 text-danger">
          {error}
        </p>
      )}

      {onMore && (
        <div className="mt-3 flex justify-end">
          <button
            type="button"
            data-inline-key-more=""
            onClick={onMore}
            className="text-[12px] leading-4 text-ink-secondary underline-offset-2 hover:text-ink hover:underline"
          >
            {t("funnel.ai.inlineKeyMore")}
          </button>
        </div>
      )}
    </div>
  );
}
