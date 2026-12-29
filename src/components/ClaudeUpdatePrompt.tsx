import { useState } from "react";
import { Check, Copy, Download, Loader2, RefreshCw, X } from "../icons";

import { t } from "@/lib/i18n";
import { useCopyFeedback } from "@/lib/copy-text";
import { ApiError } from "@/state/api";
import { api, useStore, type InstanceInfo } from "@/state/store";
import { friendlyError } from "@/lib/plain-error";

const UPDATE_COMMAND = "claude update";

type Phase =
  | { kind: "ask" }
  | { kind: "updating" }
  | { kind: "updated"; version: string }
  | { kind: "manual" }
  | { kind: "failed"; error: string; command: string | null };

/** The command the server sent with a failed update: it names the copy dusk bot runs and the account that owns it. */
export function claudeUpdateCommandIn(error: unknown): string | null {
  const command = error instanceof ApiError ? error.body?.command : undefined;
  return typeof command === "string" && command ? command : null;
}

export function ClaudeUpdatePrompt({
  instance,
  onRetry,
}: {
  instance: InstanceInfo;
  onRetry?: () => void;
}) {
  const { refreshInstances } = useStore();
  const [phase, setPhase] = useState<Phase>({ kind: "ask" });
  const command = (phase.kind === "failed" && phase.command) || instance.snapshot.update?.command || UPDATE_COMMAND;
  const { state: copyState, copy: copyCommand } = useCopyFeedback(command);
  const copyLabel = t(copyState === "failed" ? "common.copyFailed" : "chat.claudeUpdate.copy");

  const update = () => {
    if (phase.kind === "updating") return;
    setPhase({ kind: "updating" });
    api<{ version: string }>(`/api/instances/${encodeURIComponent(instance.instanceId)}/claude-update`, {
      method: "POST",
      body: JSON.stringify({}),
    })
      .then(async ({ version }) => {
        setPhase({ kind: "updated", version });
        await Promise.resolve(refreshInstances()).catch(() => {});
      })
      .catch((error: unknown) =>
        setPhase({ kind: "failed", error: friendlyError(error), command: claudeUpdateCommandIn(error) }),
      );
  };

  const retry = onRetry && (
    <button
      type="button"
      onClick={onRetry}
      className="flex items-center gap-1.5 rounded-full border border-transparent px-2.5 py-1 text-[13px] text-ink hover:bg-raised-hover"
    >
      <RefreshCw size={12} aria-hidden="true" /> {t("chat.retry")}
    </button>
  );

  return (
    <div className="mt-2 text-[13px] text-ink" role="group" aria-label={t("chat.claudeUpdate.aria")}>
      {phase.kind === "ask" && (
        <>
          <p className="leading-relaxed">{t("chat.claudeUpdate.offer")}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={update}
              className="ui-button-primary flex items-center gap-1.5 rounded-full bg-ink px-3 py-1 text-[13px] font-medium text-app hover:bg-ink/85"
            >
              <Download size={12} aria-hidden="true" /> {t("chat.claudeUpdate.doIt")}
            </button>
            <button
              type="button"
              onClick={() => setPhase({ kind: "manual" })}
              className="rounded-full border border-transparent px-3 py-1 text-[13px] text-ink-secondary hover:bg-raised-hover hover:text-ink"
            >
              {t("chat.claudeUpdate.myself")}
            </button>
          </div>
        </>
      )}
      {phase.kind === "updating" && (
        <p className="flex items-center gap-2 text-ink-secondary" aria-live="polite">
          <Loader2 size={13} className="animate-spin" aria-hidden="true" /> {t("chat.claudeUpdate.updating")}
        </p>
      )}
      {phase.kind === "updated" && (
        <>
          <p className="flex items-center gap-1.5 text-success" aria-live="polite">
            <Check size={13} aria-hidden="true" /> {t("engines.claudeUpdated", { version: phase.version })}
          </p>
          {retry && <div className="mt-2">{retry}</div>}
        </>
      )}
      {(phase.kind === "manual" || phase.kind === "failed") && (
        <>
          {phase.kind === "failed" && <p className="mb-1.5 break-words text-danger">{phase.error}</p>}
          {!(phase.kind === "failed" && phase.command) && <p className="leading-relaxed text-ink-secondary">{t("chat.claudeUpdate.manual")}</p>}
          <div className="mt-1.5 flex items-center gap-1 rounded-md bg-inset/60 px-2 py-1 font-mono text-[12px]">
            <span className="min-w-0 flex-1 select-all break-words">{command}</span>
            <button
              type="button"
              onClick={copyCommand}
              aria-label={copyLabel}
              title={copyLabel}
              className="rounded-md p-1 text-ink-secondary hover:bg-raised hover:text-ink"
            >
              {copyState === "copied" ? <Check size={13} className="text-success" /> : copyState === "failed" ? <X size={13} className="text-danger" /> : <Copy size={13} />}
            </button>
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            {retry}
            {phase.kind === "failed" && (
              <button
                type="button"
                onClick={update}
                className="rounded-full border border-transparent px-2.5 py-1 text-[13px] text-ink-secondary hover:bg-raised-hover hover:text-ink"
              >
                {t("chat.claudeUpdate.tryAgain")}
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
