import { useEffect, useRef, useState } from "react";
import { AlertTriangle, Check, Copy, Download, ExternalLink, KeyRound, Loader2, LogIn, TerminalSquare, X } from "../icons";
import { api, type InstanceInfo, useStore } from "@/state/store";
import { cn } from "@/lib/cn";
import { t } from "@/lib/i18n";
import { installFailedText, installReasonOf } from "@/lib/install-failure";
import { copyText } from "@/lib/copy-text";
import { DEVICE_SIGN_IN_COPY, DeviceSignIn, deviceSignInProvider } from "./DeviceSignIn";
import { ClaudeSignIn } from "./ClaudeSignIn";
import { claudeUpdateCommandIn } from "./ClaudeUpdatePrompt";
import { RefreshEngines } from "./EngineLibrary";
import { AppCopyNotice, AppCopySetup } from "./EngineAppCopy";
import { installCommandFor, installsHere, noteAppCopySwitch } from "@/state/engine-install";

export { installCommandFor };
export { isApiKeyEngine, needsCli, needsSignIn, offersSignIn } from "@/lib/engine-needs";
import { keyEntry, keyForInstance, type KeyId } from "./keys/key-catalog";
import { openKeySettings } from "./keys/key-focus";
import { KeyRow, SavedKeyLine } from "./keys/KeyRow";
import { OpenAiCompatUrl } from "./keys/KeyPanels";
import { Card, CopyRow, ItemRow, NavRow, NoteRow, rowCls } from "./ListRows";
import { openExternalLink } from "@/lib/app-links";
import { friendlyError } from "@/lib/plain-error";
import { apiKeySetup, isApiKeyEngine, needsCli, needsSignIn } from "@/lib/engine-needs";

/** An AI app that simply isn't installed yet: the setup card says so, so the probe's own line is only news after a check. */
export function notInstalledYet(reason: string | undefined): boolean {
  return Boolean(reason && /CLI not found$|isn't installed, or isn't on this app's PATH/.test(reason));
}

export function serverTerminal(cloudHome: boolean): boolean {
  return Boolean(window.duskDesktop?.openInstallTerminal) && window.duskDesktop?.remoteClient?.active !== true && !cloudHome;
}

export function grokKeyInstead(instance: InstanceInfo): boolean {
  return instance.driverKind === "grokAgent" && needsCli(instance) && !installsHere(instance.install);
}

export function CommandRow({
  command,
  actionLabel,
  compact = false,
  allowTerminal = true,
}: {
  command: string;
  actionLabel: string;
  compact?: boolean;
  allowTerminal?: boolean;
}) {
  const [status, setStatus] = useState<"copied" | "failed" | "opened" | null>(null);
  const [noTerminal, setNoTerminal] = useState(false);
  const canOpen = typeof window !== "undefined" && allowTerminal && serverTerminal(false) && !noTerminal;

  const settle = (next: "copied" | "failed" | "opened") => {
    setStatus(next);
    window.setTimeout(() => setStatus(null), 2200);
  };

  const copy = async () => {
    const result = await copyText(command);
    if (result !== "empty") settle(result);
  };
  const copyIcon = (size: number) => status === "copied" ? <Check size={size} className="text-success" />
    : status === "failed" ? <X size={size} className="text-danger" /> : <Copy size={size} />;

  const openTerminal = async () => {
    const opened = await window.duskDesktop!.openInstallTerminal!(command);
    if (!opened) setNoTerminal(true);
    settle(opened ? "opened" : "copied");
  };
  const noTerminalNote = noTerminal && <p role="status" className="mt-1.5 text-[11px] leading-relaxed text-ink-secondary">{t("engineSetup.noTerminal")}</p>;

  if (compact) {
    return (
      <>
      <div className="mt-2 flex min-w-0 items-center gap-1.5 rounded-lg border border-transparent bg-app px-2 py-1.5">
        <code className="min-w-0 flex-1 truncate font-mono text-[11px] text-ink-secondary" title={command}>
          {command}
        </code>
        <button
          type="button"
          onClick={() => void copy()}
          aria-label={t("engineSetup.copyCommand")}
          title={t("engineSetup.copyCommand")}
          className="flex shrink-0 items-center gap-1 rounded-md px-1.5 py-1 text-[11px] font-medium text-ink-secondary hover:bg-control hover:text-ink"
        >
          {copyIcon(12)}
          {t(status === "copied" ? "engineSetup.copied" : status === "failed" ? "common.copyFailed" : "engineSetup.copy")}
        </button>
        {canOpen && (
          <button
            type="button"
            onClick={() => void openTerminal()}
            aria-label={actionLabel}
            title={actionLabel}
            className="flex shrink-0 items-center gap-1 rounded-md bg-ink px-2 py-1 text-[11px] font-semibold text-app hover:bg-ink/85"
          >
            {status === "opened" ? <Check size={12} /> : <TerminalSquare size={12} />}
            {status === "opened" ? t("engineSetup.opened") : t("engineSetup.terminal")}
          </button>
        )}
        <span aria-live="polite" className="sr-only">
          {status === "opened" ? t("engineSetup.openedHint") : ""}
        </span>
      </div>
      {noTerminalNote}
      </>
    );
  }

  return (
    <div className="mt-3">
      <div className="flex min-w-0 items-center gap-2 rounded-lg border border-transparent bg-app px-2.5 py-2">
        <code className="min-w-0 flex-1 truncate font-mono text-[12px] text-ink-secondary" title={command}>
          {command}
        </code>
        {canOpen && (
          <button
            type="button"
            onClick={() => void copy()}
            aria-label={t("engineSetup.copyCommand")}
            title={t("engineSetup.copyCommand")}
            className="flex shrink-0 items-center gap-1 rounded-md px-1.5 py-1 text-[12px] font-medium text-ink-secondary hover:bg-control hover:text-ink"
          >
            {copyIcon(12)}
            {t(status === "copied" ? "engineSetup.copied" : status === "failed" ? "common.copyFailed" : "engineSetup.copy")}
          </button>
        )}
      </div>

      {canOpen ? (
        <>
          <button
            type="button"
            onClick={() => void openTerminal()}
            className="mt-2 flex w-full items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-ink px-3 py-2 text-[13px] font-semibold text-app hover:bg-ink/85"
          >
            {status === "opened" ? <Check size={14} /> : <TerminalSquare size={14} />}
            {status === "opened" ? t("engineSetup.terminalOpened") : actionLabel}
          </button>
          <p aria-live="polite" className="mt-1.5 text-center text-[11px] text-ink-tertiary">
            {status === "opened" ? t("engineSetup.pasteHint") : t("engineSetup.copyOnOpenHint")}
          </p>
        </>
      ) : (
        <button
          type="button"
          onClick={() => void copy()}
          className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg bg-control px-3 py-2 text-[13px] font-semibold text-ink hover:bg-raised-hover"
        >
          {copyIcon(14)}
          {t(status === "copied" ? "engineSetup.commandCopied" : status === "failed" ? "common.copyFailed" : "engineSetup.copyCommand")}
        </button>
      )}
      {noTerminalNote}
    </div>
  );
}

function ServerEngineInstall({ instance, mode, quiet = false, rows }: { instance: InstanceInfo; mode: "install" | "update"; quiet?: boolean; rows?: { title: string; hint: string } }) {
  const { dispatch, refreshModels } = useStore();
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fixCommand, setFixCommand] = useState<string | null>(null);
  const standalone = instance.install?.server?.standalone;

  const run = async () => {
    if (busy) return;
    setBusy(true);
    setDone(false);
    setError(null);
    setFixCommand(null);
    try {
      const { instances, usingAppCopy } = await api(`/api/instances/${encodeURIComponent(instance.instanceId)}/install`, { method: "POST" });
      noteAppCopySwitch(instance.instanceId, usingAppCopy === true);
      const installed = (instances as InstanceInfo[] | undefined)?.find((candidate) => candidate.instanceId === instance.instanceId);
      if (instances) dispatch({ type: "instances", instances });
      if (installed?.snapshot.state !== "available") throw new Error("not available after install");
      setDone(true);
      await refreshModels(instance.instanceId).catch(() => {});
    } catch (cause) {
      const command = claudeUpdateCommandIn(cause);
      setFixCommand(command);
      setError(command ? friendlyError(cause) : installFailedText(installReasonOf(cause), instance.displayName));
    } finally {
      setBusy(false);
    }
  };

  const label = busy ? t("engineSetup.serverInstalling")
    : error ? t("common.tryAgain")
      : t(mode === "update" ? "engineSetup.serverUpdate" : "engineSetup.serverInstall", { name: instance.displayName });

  if (rows) {
    return (
      <>
        <ItemRow title={rows.title} hint={rows.hint} tone="warn">
          <button type="button" className="ui-button" disabled={busy} onClick={() => void run()}>{label}</button>
        </ItemRow>
        {done && !busy && <NoteRow>{t("engineSetup.installVerified")}</NoteRow>}
        {!busy && <AppCopyNotice instance={instance} className={rowCls} />}
        {error && <NoteRow tone="danger">{error}</NoteRow>}
        {error && fixCommand && <CopyRow title={t("settings.s2.engine.command")} text={fixCommand} copyLabel={t("engineSetup.copyCommand")} />}
      </>
    );
  }

  return (
    <div className="mt-3 space-y-2">
      <button
        type="button"
        disabled={busy}
        onClick={() => void run()}
        className={cn("flex w-full items-center justify-center gap-2 rounded-lg px-3 py-2 text-[13px] font-semibold disabled:cursor-wait disabled:opacity-70",
          quiet ? "bg-control text-ink hover:bg-raised-hover" : "ui-button-primary bg-ink text-app hover:bg-ink/85")}
      >
        {busy ? <Loader2 size={14} className="animate-spin" aria-hidden="true" /> : <Download size={14} aria-hidden="true" />}
        {label}
      </button>
      {standalone && mode === "install" && !busy && !done && (
        <p className="text-center text-[11px] text-ink-tertiary">
          {/* Decimal megabytes, as macOS and Windows show file sizes. */}
          {t("engineSetup.standaloneDownloadNote", { mb: Math.max(1, Math.round(standalone.downloadBytes / 1_000_000)) })}
        </p>
      )}
      {done && !busy && <p role="status" className="text-center text-[11px] text-success">{t("engineSetup.installVerified")}</p>}
      {!busy && <AppCopyNotice instance={instance} />}
      {error && <p role="alert" className="text-center text-[12px] leading-relaxed text-danger">{error}</p>}
      {error && fixCommand && <CommandRow command={fixCommand} actionLabel={t("engineSetup.openUpdate")} compact />}
    </div>
  );
}

/** `quiet` keeps an optional update from competing with a card's main action (Sign in). */
export function EngineUpdateNotice({
  update,
  instance,
  className,
  quiet = false,
  rows = false,
}: {
  update: NonNullable<InstanceInfo["snapshot"]["update"]>;
  instance?: InstanceInfo;
  className?: string;
  quiet?: boolean;
  /** drawn as rows of the Settings card it sits in, not as its own box */
  rows?: boolean;
}) {
  if (rows) {
    return (
      <div data-engine-update-notice="" className="contents">
        {instance?.install?.server
          ? <ServerEngineInstall instance={instance} mode="update" quiet={quiet} rows={{ title: update.title, hint: update.message }} />
          : <>
            <ItemRow title={update.title} hint={update.message} tone="warn" />
            <CopyRow title={t("engineSetup.openUpdate")} text={update.command} copyLabel={t("engineSetup.copyCommand")} />
          </>}
      </div>
    );
  }
  return (
    <div
      data-engine-update-notice
      className={cn("py-1", className)}
    >
      <div className="flex items-start gap-2">
        <AlertTriangle size={14} className="mt-0.5 shrink-0 text-warning" aria-hidden="true" />
        <div className="min-w-0">
          <div className="text-[13px] font-semibold text-ink">{update.title}</div>
          <p className="mt-0.5 text-[12px] leading-relaxed text-ink-secondary">{update.message}</p>
        </div>
      </div>
      {instance?.install?.server
        ? <ServerEngineInstall instance={instance} mode="update" quiet={quiet} />
        : <CommandRow command={update.command} actionLabel={t("engineSetup.openUpdate")} compact />}
    </div>
  );
}

export function EngineWarningNotice({
  warning,
  className,
  rows = false,
}: {
  warning: NonNullable<InstanceInfo["snapshot"]["warning"]>;
  className?: string;
  rows?: boolean;
}) {
  if (rows) return <div data-engine-warning-notice="" className="contents"><ItemRow title={warning.title} hint={warning.message} tone="warn" /></div>;
  return (
    <div
      data-engine-warning-notice
      className={cn("py-1", className)}
    >
      <div className="flex items-start gap-2">
        <AlertTriangle size={14} className="mt-0.5 shrink-0 text-warning" aria-hidden="true" />
        <div className="min-w-0">
          <div className="text-[13px] font-semibold text-ink">{warning.title}</div>
          <p className="mt-0.5 text-[12px] leading-relaxed text-ink-secondary">{warning.message}</p>
        </div>
      </div>
    </div>
  );
}

export function ManagedEngineSetup({ instance, signInOnly, autoStart = false, onAutoStart }: {
  instance: InstanceInfo;
  signInOnly: boolean;
  autoStart?: boolean;
  onAutoStart?: () => void;
}) {
  const { refreshInstances, refreshModels } = useStore();
  const [busy, setBusy] = useState<"install" | "signin" | "complete" | "check" | "cancel" | null>(null);
  const [error, setError] = useState<{ from: "install" | "signin" | "complete" | "check" | "cancel"; text: string } | null>(null);
  const [flow, setFlow] = useState<{ flowId: string; authorizationUrl: string } | null>(null);
  const [callbackUrl, setCallbackUrl] = useState("");
  const [copyStatus, setCopyStatus] = useState<"copied" | "failed" | null>(null);
  const copyTimer = useRef<number | null>(null);
  const autoStarted = useRef(false);
  const managed = instance.install?.managed;

  useEffect(() => () => {
    if (copyTimer.current !== null) window.clearTimeout(copyTimer.current);
  }, []);

  useEffect(() => {
    if (!flow || instance.snapshot.authenticated) return;
    const timer = window.setInterval(() => void refreshInstances(), 2_000);
    return () => window.clearInterval(timer);
  }, [flow, instance.snapshot.authenticated, refreshInstances]);

  const run = async (kind: NonNullable<typeof busy>, action: () => Promise<void>) => {
    setBusy(kind);
    setError(null);
    try { await action(); }
    catch (cause) { setError({ from: kind, text: kind === "install" ? installFailedText(installReasonOf(cause), instance.displayName) : friendlyError(cause) }); }
    finally { setBusy(null); }
  };

  const install = () => run("install", async () => {
    try {
      await api(`/api/instances/${encodeURIComponent(instance.instanceId)}/install`, { method: "POST" });
    } finally {
      await refreshInstances().catch(() => {});
    }
  });

  const signIn = () => run("signin", async () => {
    const { auth } = await api(`/api/instances/${encodeURIComponent(instance.instanceId)}/auth/start`, { method: "POST" })
      .catch(async (cause: unknown) => { await refreshInstances().catch(() => {}); throw cause; });
    if (auth.phase === "succeeded") {
      await refreshInstances();
      await refreshModels(instance.instanceId);
      return;
    }
    if (!auth.flowId || !auth.authorizationUrl) throw new Error(t("engineSetup.googleNoLink"));
    if (flow?.flowId !== auth.flowId) setCallbackUrl("");
    setCopyStatus(null);
    setFlow({ flowId: auth.flowId, authorizationUrl: auth.authorizationUrl });
  });

  const openInBrowser = () => {
    if (!flow) return;
    setError(null);
    void openExternalLink(flow.authorizationUrl).catch(() => setError({ from: "signin", text: t("engineSetup.openFailed") }));
  };

  const copyLink = async () => {
    if (!flow) return;
    const result = await copyText(flow.authorizationUrl);
    if (result === "empty") return;
    setCopyStatus(result);
    if (copyTimer.current !== null) window.clearTimeout(copyTimer.current);
    copyTimer.current = window.setTimeout(() => setCopyStatus(null), 2200);
  };

  const cancel = () => run("cancel", async () => {
    const current = flow;
    setFlow(null);
    setCallbackUrl("");
    setCopyStatus(null);
    if (!current) return;
    await api(`/api/instances/${encodeURIComponent(instance.instanceId)}/auth/cancel`, {
      method: "POST",
      body: JSON.stringify({ flowId: current.flowId }),
    }).catch(() => {});
  });

  useEffect(() => {
    if (!autoStart || !signInOnly || autoStarted.current) return;
    autoStarted.current = true;
    onAutoStart?.();
    void signIn();
  }, [autoStart, signInOnly]);

  const pasteCode = instance.authentication?.method === "paste-code";

  const complete = () => run("complete", async () => {
    if (!flow) return;
    await api(`/api/instances/${encodeURIComponent(instance.instanceId)}/auth/complete`, {
      method: "POST",
      body: JSON.stringify(pasteCode ? { flowId: flow.flowId, code: callbackUrl } : { flowId: flow.flowId, callbackUrl }),
    }).catch((cause: unknown) => {
      // only a 400 (turned away before use) or 409 (still finishing) leaves this sign-in open; anything else ended it
      const status = (cause as { status?: number }).status;
      if (status !== 400 && status !== 409) { setFlow(null); setCallbackUrl(""); }
      throw cause;
    });
    setCallbackUrl("");
    setFlow(null);
    await refreshInstances();
    await refreshModels(instance.instanceId);
  });

  const check = () => run("check", async () => {
    await refreshInstances();
    await refreshModels(instance.instanceId);
  });

  if (!signInOnly) {
    if (!managed) return null;
    return (
      <div className="mt-3 min-w-0">
        <button
          type="button"
          disabled={busy !== null}
          onClick={() => void install()}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-ink px-3 py-2 text-[13px] font-semibold text-app hover:bg-ink/85 disabled:cursor-wait disabled:opacity-70"
        >
          {busy === "install" ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
          {busy === "install" ? t("engineSetup.installing") : managed.label}
        </button>
        <p className="mt-1.5 text-center text-[11px] text-ink-tertiary">
          {t("engineSetup.downloadNote", { mb: Math.ceil(managed.downloadBytes / 1024 / 1024) })}
        </p>
        {error?.from === "install" && <p className="mt-2 min-w-0 text-[12px] text-danger [overflow-wrap:anywhere]">{error.text}</p>}
      </div>
    );
  }

  return (
    <div className="mt-3 min-w-0 space-y-2">
      {!flow ? (
        <button
          type="button"
          disabled={busy !== null}
          onClick={() => void signIn()}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-ink px-3 py-2 text-[13px] font-semibold text-app hover:bg-ink/85 disabled:cursor-wait disabled:opacity-70"
        >
          {busy === "signin" ? <Loader2 size={14} className="animate-spin" /> : <LogIn size={14} />}
          {busy === "signin" ? t("engineSetup.startingGoogle") : t("engineSetup.signInGoogle")}
        </button>
      ) : (
        <div className="flex flex-wrap items-center gap-2" data-antigravity-link-actions="">
          <button
            type="button"
            disabled={busy !== null}
            data-antigravity-open=""
            onClick={openInBrowser}
            className="flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-lg bg-ink px-3 py-2 text-[13px] font-semibold text-app hover:bg-ink/85 disabled:opacity-50"
          >
            <ExternalLink size={14} aria-hidden="true" />
            {t("engineSetup.openInBrowser")}
          </button>
          <button
            type="button"
            disabled={busy !== null}
            data-antigravity-copy-link=""
            onClick={() => void copyLink()}
            className="flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-control px-3 py-2 text-[13px] font-medium text-ink hover:bg-raised-hover disabled:opacity-50"
          >
            {copyStatus === "copied"
              ? <Check size={14} className="text-success" aria-hidden="true" />
              : copyStatus === "failed"
                ? <X size={14} className="text-danger" aria-hidden="true" />
                : <Copy size={14} aria-hidden="true" />}
            {t(copyStatus === "copied" ? "engineSetup.copied" : copyStatus === "failed" ? "common.copyFailed" : "engineSetup.copyLink")}
          </button>
        </div>
      )}
      {busy === "signin" && <p role="status" className="text-[12px] text-ink-secondary">{t("engineSetup.antigravityStarting")}</p>}
      {flow && pasteCode && (
        <form
          className="rounded-lg border border-transparent bg-app px-2.5 py-2 text-[12px] text-ink-secondary"
          onSubmit={(event) => { event.preventDefault(); if (callbackUrl.trim() && busy === null) void complete(); }}
        >
          <p className="leading-relaxed">{t("engineSetup.googlePasteHint")}</p>
          <input
            value={callbackUrl}
            onChange={(event) => setCallbackUrl(event.target.value)}
            aria-label={t("onboarding.meet.paste", { name: "Google" })}
            placeholder={t("onboarding.meet.paste", { name: "Google" })}
            spellCheck={false}
            autoCorrect="off"
            autoCapitalize="off"
            className="mt-2 w-full rounded-md border border-transparent bg-inset px-2 py-1.5 text-[11px] text-ink outline-none focus:border-accent"
          />
          <div className="mt-2 flex items-center gap-2">
            <button
              type="submit"
              disabled={!callbackUrl.trim() || busy !== null}
              className="flex-1 rounded-md bg-control px-2 py-1.5 font-medium text-ink hover:bg-raised-hover disabled:opacity-50"
            >
              {busy === "complete" ? t("engineSetup.sending") : t("onboarding.meet.pasteSubmit")}
            </button>
            <button
              type="button"
              disabled={busy !== null}
              data-antigravity-cancel=""
              onClick={() => void cancel()}
              className="shrink-0 rounded-md px-2.5 py-1.5 text-ink-secondary hover:bg-control hover:text-ink disabled:opacity-50"
            >
              {t("common.cancel")}
            </button>
          </div>
        </form>
      )}
      {flow && !pasteCode && (
        <>
          <button type="button" onClick={() => void check()} className="w-full rounded-lg bg-control px-3 py-2 text-[12px] font-semibold text-ink hover:bg-raised-hover">
            {busy === "check" ? t("common.checking") : t("engineSetup.finishedSignIn")}
          </button>
          <details className="rounded-lg border border-transparent bg-app px-2.5 py-2 text-[12px] text-ink-secondary">
            <summary className="cursor-pointer select-none">{t("engineSetup.otherComputer")}</summary>
            <p className="mt-2 leading-relaxed">{t("engineSetup.otherComputerHint")}</p>
            <input
              value={callbackUrl}
              onChange={(event) => setCallbackUrl(event.target.value)}
              aria-label={t("engineSetup.otherComputerUrl")}
              placeholder="http://127.0.0.1:…/?code=…"
              className="mt-2 w-full rounded-md border border-transparent bg-inset px-2 py-1.5 text-[11px] text-ink outline-none focus:border-accent"
            />
            <button
              type="button"
              disabled={!callbackUrl.trim() || busy !== null}
              onClick={() => void complete()}
              className="mt-2 w-full rounded-md bg-control px-2 py-1.5 font-medium text-ink disabled:opacity-50"
            >
              {busy === "complete" ? t("engineSetup.sending") : t("engineSetup.sendRedirect")}
            </button>
          </details>
        </>
      )}
      {error && <p className="min-w-0 text-[12px] text-danger [overflow-wrap:anywhere]">{error.text}</p>}
    </div>
  );
}

export function hasSavedApiKey(instance: InstanceInfo): boolean {
  return isApiKeyEngine(instance) && instance.snapshot.authenticated === true;
}

function inlineKey(instance: InstanceInfo): KeyId | undefined {
  const key = keyForInstance(instance.instanceId);
  return key && keyEntry(key).kind === "key" ? key : undefined;
}

export const openKeysFor = (instance?: InstanceInfo) =>
  openKeySettings(instance ? keyForInstance(instance.instanceId) ?? (instance.driverKind === "openai-compat" ? "openaiCompat" : undefined) : undefined);

export function ApiKeyHint({ instance }: { instance: InstanceInfo }) {
  const key = window.duskDesktop?.remoteClient?.active === true ? undefined : inlineKey(instance);
  return (
    <>
      <div className="mt-0.5 text-[12px] leading-4 text-ink-tertiary">{t("model.apiKeyHint")}</div>
      {key && <SavedKeyLine id={key} />}
    </>
  );
}

export function InstanceAccountNotes({ instance, listsModels }: { instance: InstanceInfo; listsModels: boolean }) {
  const account = instance.snapshot.authenticated && instance.snapshot.account
    ? [instance.snapshot.account.email, instance.snapshot.account.organization].filter(Boolean).join(" · ")
    : null;
  return (
    <>
      {account !== null && <p className="mt-1 truncate text-[12px] leading-4 text-ink-tertiary" title={account}>{account}</p>}
      {instance.modelsUnconfirmed && listsModels && (
        <p data-models-unconfirmed className="mt-1 text-[12px] leading-4 text-ink-tertiary">
          {t("model.unconfirmed", { name: instance.displayName })}
        </p>
      )}
    </>
  );
}

function GrokKeyInstead({ className, unframed }: { className?: string; unframed: boolean }) {
  const remote = window.duskDesktop?.remoteClient?.active === true;
  return (
    <div data-engine-setup-key-instead className={cn(!unframed && "rounded-xl border border-transparent bg-control/30 p-3", className)}>
      <div className="flex items-start gap-2.5">
        <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg bg-inset text-ink-secondary">
          <KeyRound size={14} />
        </span>
        <p className="min-w-0 text-[13px] leading-relaxed text-ink">{t("engineSetup.grok.notInstalled")}</p>
      </div>
      {!remote && <KeyRow id="xai" bare via="model_picker" className="mt-2 px-0 pb-0" />}
    </div>
  );
}

function ApiKeyEngineSetup({ instance, className, unframed, configured = false }: { instance: InstanceInfo; className?: string; unframed: boolean; configured?: boolean }) {
  const { dispatch } = useStore();
  const remote = window.duskDesktop?.remoteClient?.active === true;
  const inline = remote ? undefined : inlineKey(instance);
  const copy = configured
    ? { title: "engineSetup.apiKey.configuredTitle", description: remote ? "engineSetup.apiKey.configuredRemote" : inline ? null : "engineSetup.apiKey.configuredDescription", action: "engineSetup.apiKey.change" } as const
    : inline === "openaiCompat"
      ? { title: "engineSetup.apiKey.compatTitle", description: "engineSetup.apiKey.inlineCompat", action: "engineSetup.apiKey.open" } as const
      : { title: "engineSetup.apiKey.title", description: remote ? "engineSetup.apiKey.remote" : inline ? "engineSetup.apiKey.inline" : "engineSetup.apiKey.description", action: "engineSetup.apiKey.open" } as const;
  return (
    <div data-engine-setup-api-key={configured ? "configured" : ""} className={cn(!unframed && "rounded-xl border border-transparent bg-control/30 p-3", className)}>
      <div className="flex items-start gap-2.5">
        <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg bg-inset text-ink-secondary">
          <KeyRound size={14} />
        </span>
        <div className="min-w-0">
          <div className="text-[13px] font-semibold text-ink">{t(copy.title, { name: instance.displayName })}</div>
          {copy.description && <p className="mt-0.5 text-[12px] leading-relaxed text-ink-secondary">{t(copy.description)}</p>}
        </div>
      </div>
      {/* An API-only engine is available only with a saved key, so unauthenticated means rejected.
          A key engine with its own CLI (DeepSeek Harness) is unauthenticated simply when no key is saved yet. */}
      {!inline && isApiKeyEngine(instance) && needsSignIn(instance) && (
        <p role="alert" className="mt-2 text-[12px] leading-relaxed text-danger">{t("engineSetup.apiKey.rejected")}</p>
      )}
      {inline === "openaiCompat" && <div className="mt-3"><OpenAiCompatUrl /></div>}
      {inline ? <KeyRow id={inline} bare via="model_picker" rejected={isApiKeyEngine(instance) && needsSignIn(instance)} className="mt-2 px-0 pb-0" /> : !remote && (
        <button
          type="button"
          onClick={() => dispatch(openKeysFor(instance))}
          className="mt-3 flex items-center gap-1.5 rounded-lg bg-raised px-3 py-1.5 text-[13px] font-medium text-ink hover:bg-raised-hover"
        >
          <KeyRound size={13} aria-hidden="true" />
          {t(copy.action)}
        </button>
      )}
    </div>
  );
}

export function ApiKeyEngineManage({ instance, className }: { instance: InstanceInfo; className?: string }) {
  if (!hasSavedApiKey(instance)) return null;
  return <ApiKeyEngineSetup instance={instance} className={className} unframed={false} configured />;
}

export function EngineSetup({
  instance,
  className,
  intent = "cloud",
  unframed = false,
  description: descriptionOverride,
  quiet = false,
  onHost = false,
  rows = false,
  autoSignIn = false,
  onAutoSignIn,
}: {
  instance: InstanceInfo;
  className?: string;
  intent?: "cloud" | "inject";
  unframed?: boolean;
  description?: string;
  quiet?: boolean;
  /** A paired desktop: sign-in and setup happen on the host, whose AIs it uses. */
  onHost?: boolean;
  /** Settings' engine page: an install drawn as rows of one card */
  rows?: boolean;
  /** Start sign-in automatically once mounted (e.g. right after adding a new account). */
  autoSignIn?: boolean;
  onAutoSignIn?: () => void;
}) {
  const { state } = useStore();
  const [checked, setChecked] = useState(false);
  const cloudHome = state.config?.cloudHome === true;
  const install = instance.install;
  const unavailable = instance.snapshot.state === "unavailable" ? instance.snapshot.reason : undefined;
  const reason = unavailable && (checked || !notInstalledYet(unavailable)) ? unavailable : undefined;
  const signInCommand = install?.signInCommand;
  const signInOnly = intent === "cloud" && needsSignIn(instance);
  const deviceSignIn = signInOnly && instance.authentication?.method === "device-code";
  const browserSignIn = signInOnly && instance.authentication?.method === "browser-pkce";
  const pasteSignIn = signInOnly && instance.authentication?.method === "paste-code" && instance.driverKind === "claudeAgent";
  const managedSignIn = signInOnly && (Boolean(install?.managed) || (instance.driverKind === "antigravityAgent" && (instance.authentication?.method === "paste-code" || instance.authentication?.method === "browser")));
  const provider = deviceSignInProvider(instance.driverKind);
  const command = signInOnly ? signInCommand : undefined;
  const title = signInOnly
    ? t("engineSetup.signInTitle", { name: instance.displayName })
    : t("engineSetup.setupTitle", { name: instance.displayName });
  const description = descriptionOverride ?? (signInOnly
    ? browserSignIn
      ? t("engineSetup.chatgpt.description")
      : deviceSignIn
      ? t(DEVICE_SIGN_IN_COPY[provider].description)
      : pasteSignIn
      ? t("engineSetup.claude.description")
      : managedSignIn
      ? t("engineSetup.managedSignIn")
      : t("engineSetup.terminalSignInCheck")
    : intent === "inject"
      ? t("engineSetup.injectDesc")
      : install?.server
        ? t("engineSetup.serverInstallDesc", { name: instance.displayName })
      : install?.managed
        ? t("engineSetup.managedDesc")
        : t("engineSetup.cantInstallHere", { name: instance.displayName }));

  // The host does not open its sign-in and setup calls to a paired desktop, so point the person there instead.
  if (onHost) {
    return (
      <div data-engine-setup-on-host className={cn("min-w-0", !unframed && "rounded-xl border border-transparent bg-control/30 p-3", className)}>
        <div className="text-[13px] font-semibold text-ink">{title}</div>
        <p className="mt-1 text-[12px] leading-relaxed text-ink-secondary">{t("remote.client.setUpOnHost", { name: instance.displayName })}</p>
      </div>
    );
  }

  if (apiKeySetup(instance)) {
    return <ApiKeyEngineSetup instance={instance} className={className} unframed={unframed} />;
  }

  if (intent === "cloud" && grokKeyInstead(instance)) {
    return <GrokKeyInstead className={className} unframed={unframed} />;
  }

  if (instance.unknownDriver) {
    return (
      <div data-engine-unknown-driver className={cn("min-w-0", !unframed && "rounded-xl border border-transparent bg-control/30 p-3", className)}>
        <div className="text-[13px] font-semibold text-ink">{t("engineSetup.unknownDriver.title")}</div>
        <p className="mt-1 min-w-0 text-[12px] leading-relaxed text-ink-secondary [overflow-wrap:anywhere]">
          {t("engineSetup.unknownDriver.body", { driver: instance.driverKind })}
        </p>
      </div>
    );
  }

  if (!install || instance.snapshot.authenticationUnavailableReason) {
    return (
      <div className={cn("min-w-0", !unframed && "rounded-xl border border-transparent bg-control/30 p-3", className)}>
        <div className="text-[13px] font-semibold text-ink">{t("engineSetup.notReady", { name: instance.displayName })}</div>
        <p className="mt-1 min-w-0 text-[12px] leading-relaxed text-ink-secondary [overflow-wrap:anywhere]">
          {instance.snapshot.authenticationUnavailableReason ?? instance.snapshot.reason ?? t("engineSetup.noReason")}
        </p>
      </div>
    );
  }

  // The app's own copy is out of reach of the person's terminal, so its sign-in is finished here.
  if (signInOnly && install.appCopy && !deviceSignIn && !browserSignIn && !pasteSignIn) {
    return <AppCopySetup instance={instance} className={className} unframed={unframed} />;
  }

  if (rows && !deviceSignIn && !browserSignIn && !pasteSignIn && !install.managed && !managedSignIn) {
    return <EngineSetupRows instance={instance} title={title} description={description} command={command ?? null}
      signInOnly={signInOnly} cloudHome={cloudHome} />;
  }

  return (
    <div className={cn("min-w-0", !unframed && "rounded-xl border border-transparent bg-control/30 p-3", className)}>
      <div className="flex items-start gap-2.5">
        <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg bg-inset text-ink-secondary">
          {signInOnly ? <LogIn size={14} /> : <Download size={14} />}
        </span>
        <div className="min-w-0">
          <div className="text-[13px] font-semibold text-ink">{title}</div>
          <p className="mt-0.5 text-[12px] leading-relaxed text-ink-secondary">{description}</p>
        </div>
      </div>

      {reason && (quiet ? (
        <details data-engine-setup-reason className="mt-2 min-w-0 text-[12px] leading-4 text-ink-tertiary">
          <summary className="cursor-pointer select-none hover:text-ink-secondary">{t("engineSetup.details")}</summary>
          <p className="mt-1 whitespace-pre-wrap [overflow-wrap:anywhere]">{reason}</p>
        </details>
      ) : (
        <p role="alert" className="mt-2 min-w-0 text-[12px] leading-relaxed [overflow-wrap:anywhere] text-danger">
          {reason}
        </p>
      ))}

      {deviceSignIn || browserSignIn ? (
        <DeviceSignIn key={instance.instanceId} instanceId={instance.instanceId} browserPkce={browserSignIn} provider={provider} />
      ) : pasteSignIn ? (
        <ClaudeSignIn key={instance.instanceId} instanceId={instance.instanceId} />
      ) : install.server && !signInOnly ? (
        <ServerEngineInstall instance={instance} mode="install" />
      ) : install.managed || managedSignIn ? (
        <ManagedEngineSetup key={instance.instanceId} instance={instance} signInOnly={signInOnly} autoStart={autoSignIn} onAutoStart={onAutoSignIn} />
      ) : command ? (
        <CommandRow command={command} actionLabel={t("engineSetup.openSignIn")} allowTerminal={!cloudHome} />
      ) : null}

      {signInOnly && signInCommand && !deviceSignIn && !browserSignIn && !pasteSignIn && !install.managed && !managedSignIn && (
        <div className="mt-3 pt-2">
          <RefreshEngines key={instance.instanceId} onChecked={() => setChecked(true)} />
        </div>
      )}

      {signInOnly && install.docsUrl && (
        <a
          href={install.docsUrl}
          target="_blank"
          rel="noreferrer"
          className="mt-2.5 inline-flex items-center gap-1.5 text-[12px] font-medium text-accent hover:underline"
        >
          <ExternalLink size={12} /> {t("engineSetup.viewGuide")}
        </a>
      )}
    </div>
  );
}

/** An engine's install or terminal sign-in as rows of one Settings card: what it needs in a line and its one action as a
 * pill (install here); a terminal sign-in adds its command to copy, Check again and the guide. */
function EngineSetupRows({ instance, title, description, command, signInOnly, cloudHome }: {
  instance: InstanceInfo;
  title: string;
  description: string;
  command: string | null;
  signInOnly: boolean;
  cloudHome: boolean;
}) {
  const { refreshInstances } = useStore();
  const [checking, setChecking] = useState(false);
  const [checkError, setCheckError] = useState<string | null>(null);
  const [opened, setOpened] = useState<boolean | null>(null);
  const [checked, setChecked] = useState(false);
  const install = instance.install!;
  const canOpen = Boolean(command) && !cloudHome && serverTerminal(false) && opened !== false;
  const unavailable = instance.snapshot.state === "unavailable" ? instance.snapshot.reason : undefined;
  const reason = unavailable && (checked || !notInstalledYet(unavailable)) ? unavailable : undefined;
  const check = async () => {
    setChecking(true);
    setCheckError(null);
    try { await refreshInstances({ reportErrors: true }); setChecked(true); }
    catch (cause) { setCheckError(friendlyError(cause)); }
    finally { setChecking(false); }
  };
  return (
    <Card data-settings-block="engine-setup">
      {install.server && !signInOnly ? (
        <ServerEngineInstall instance={instance} mode="install" rows={{ title, hint: description }} />
      ) : !signInOnly ? (
        <ItemRow title={title} hint={description} tone="warn" />
      ) : (
        <>
          <ItemRow title={title} hint={description}>
            {canOpen && (
              <button type="button" className="ui-button" onClick={() => void window.duskDesktop!.openInstallTerminal!(command!).then((done) => setOpened(Boolean(done)))}>
                {opened ? t("engineSetup.opened") : t("engineSetup.terminal")}
              </button>
            )}
          </ItemRow>
          {command && <CopyRow title={t("settings.s2.engine.command")} text={command} copyLabel={t("engineSetup.copyCommand")} />}
          {opened === false && <NoteRow>{t("engineSetup.noTerminal")}</NoteRow>}
        </>
      )}
      {reason && <NoteRow tone="danger">{reason}</NoteRow>}
      {signInOnly && install.signInCommand && (
        <NavRow drill={false} title={checking ? t("common.checking") : t("engines.library.refresh")} hint={t("settings.s2.engine.sameMachineShort")} disabled={checking} onClick={() => void check()} />
      )}
      {checkError && <NoteRow tone="danger">{t("engineSetup.checkFailed", { reason: checkError })}</NoteRow>}
      {signInOnly && install.docsUrl && <NavRow external title={t("engineSetup.viewGuide")} onClick={() => void openExternalLink(install.docsUrl!)} />}
    </Card>
  );
}
