import { useEffect, useState } from "react";
import { Check, Copy } from "../../icons";
import { api } from "@/state/api";
import { cn } from "@/lib/cn";
import { useCopyFeedback } from "@/lib/copy-text";
import { t } from "@/lib/i18n";
import { resultLines, type CallView, type DiffLine } from "@/lib/tool-call-view";
import type { MessageAttachmentContext } from "../AttachmentPreview";
import { SourceList } from "./Sources";

const TAIL_LINES = 6;
const LIST_LIMIT = 12;
const DIFF_LIMIT = 160;

/** What an opened call shows: the terminal for a command, the diff for an edit, the hits for a search, else its input and result. */
export function ToolCallBody({ view, full, liveTail, frozen = false }: { view: CallView; full: FullOutput; liveTail?: readonly string[]; frozen?: boolean }) {
  const output = full.output ?? view.output;
  const shown = { ...view, output, ...(output !== view.output && (view.kind === "search" || view.kind === "list" || view.kind === "web") ? { results: resultLines(output) } : {}) };
  return (
    <div className="adv-body" data-tool-body={view.kind}>
      {view.kind === "command" ? <TerminalBlock view={liveTail?.length && (frozen || !output) ? { ...shown, output: liveTail.join("\n") } : shown} />
        : view.diff?.length ? <DiffBlock view={shown} />
        : view.kind === "web" && view.sources?.length ? <div className="adv-block"><SourceList sources={view.sources} /></div>
        : view.kind === "read" ? <TextBlock label={view.path} text={output} empty={emptyLine(view)} />
        : (view.kind === "search" || view.kind === "list" || view.kind === "web") && shown.results ? <ResultList results={shown.results} />
        : <InputOutput view={shown} />}
      {(full.state === "loading" || full.state === "failed") && <p className="adv-hint" role="status">{t(full.state === "loading" ? "toolDetail.loadingFull" : "toolDetail.partial")}</p>}
    </div>
  );
}

function emptyLine(view: CallView): string {
  return view.state === "running" ? t("toolDetail.waiting") : view.state === "unknown" ? t("toolDetail.unverified") : t("toolDetail.noOutput");
}

function CopyButton({ text, label }: { text: string; label: string }) {
  const { state, copy } = useCopyFeedback(text);
  return (
    <button type="button" className="adv-copy" aria-label={state === "copied" ? t("advanced.copied") : label} onClick={copy} data-copy-state={state}>
      {state === "copied" ? <Check size={13} aria-hidden="true" /> : <Copy size={13} aria-hidden="true" />}
    </button>
  );
}

function TerminalBlock({ view }: { view: CallView }) {
  const [all, setAll] = useState(false);
  const lines = view.output ? view.output.replace(/\n+$/, "").split("\n") : [];
  const longer = lines.length > TAIL_LINES;
  const shown = all || !longer ? lines : lines.slice(-TAIL_LINES);
  return (
    <div className="adv-block adv-terminal" data-failed={view.state === "failed" ? "" : undefined}>
      <div className="adv-block-head">
        <pre dir="ltr" className="adv-command"><span aria-hidden="true" className="adv-prompt">$ </span>{view.command ?? view.target}</pre>
        {view.command && <CopyButton text={view.command} label={t("advanced.copyCommand")} />}
      </div>
      {lines.length > 0
        ? <pre dir="ltr" className={cn("adv-output", all && "adv-output-all", longer && !all && "adv-output-tail")}>{shown.join("\n")}</pre>
        : <p className="adv-empty">{emptyLine(view)}</p>}
      {longer && (
        <button type="button" className="adv-more" aria-expanded={all} onClick={() => setAll((value) => !value)}>
          {all ? t("advanced.showLess") : t("advanced.showAllLines", { count: lines.length })}
        </button>
      )}
    </div>
  );
}

function DiffBlock({ view }: { view: CallView }) {
  const [all, setAll] = useState(false);
  const lines = view.diff ?? [];
  const shown = all ? lines : lines.slice(0, DIFF_LIMIT);
  return (
    <div className="adv-block adv-diff">
      <div className="adv-block-head">
        <span dir="ltr" className="adv-path">{view.path ?? view.target}</span>
        <span className="adv-stats" aria-label={t("advanced.lineStats", { added: view.added ?? 0, removed: view.removed ?? 0 })}>
          {view.added ? <span className="adv-add">+{view.added}</span> : null}
          {view.removed ? <span className="adv-del">−{view.removed}</span> : null}
        </span>
      </div>
      <div dir="ltr" className="adv-diff-lines" role="table" aria-label={t("advanced.changes")}>
        {shown.map((line, index) => <DiffRow key={index} line={line} numbered={view.numbered === true} />)}
      </div>
      {lines.length > DIFF_LIMIT && (
        <button type="button" className="adv-more" aria-expanded={all} onClick={() => setAll((value) => !value)}>
          {all ? t("advanced.showLess") : t("advanced.showAllLines", { count: lines.length })}
        </button>
      )}
    </div>
  );
}

const SIGN: Record<DiffLine["type"], string> = { add: "+", del: "−", ctx: " ", fold: "" };

function DiffRow({ line, numbered }: { line: DiffLine; numbered: boolean }) {
  if (line.type === "fold") {
    return <div role="row" className="adv-diff-fold"><span role="cell">{line.count ? t(line.count === 1 ? "advanced.unchanged.one" : "advanced.unchanged", { count: line.count }) : "⋯"}</span></div>;
  }
  return (
    <div role="row" className="adv-diff-row" data-line={line.type}>
      {numbered && <span role="cell" className="adv-gutter">{line.newNo ?? ""}</span>}
      <span role="cell" className="adv-sign" aria-label={line.type === "add" ? t("advanced.added") : line.type === "del" ? t("advanced.removed") : undefined}>{SIGN[line.type]}</span>
      <span role="cell" className="adv-code">{line.text || " "}</span>
    </div>
  );
}

function TextBlock({ label, text, empty }: { label?: string; text?: string; empty: string }) {
  const [all, setAll] = useState(false);
  const lines = text ? text.replace(/\n+$/, "").split("\n") : [];
  const limit = LIST_LIMIT;
  return (
    <div className="adv-block">
      {label && <div className="adv-block-head"><span dir="ltr" className="adv-path">{label}</span></div>}
      {lines.length ? <pre dir="ltr" className={cn("adv-output", all && "adv-output-all")}>{(all ? lines : lines.slice(0, limit)).join("\n")}</pre> : <p className="adv-empty">{empty}</p>}
      {lines.length > limit && (
        <button type="button" className="adv-more" aria-expanded={all} onClick={() => setAll((value) => !value)}>
          {all ? t("advanced.showLess") : t("advanced.showAllLines", { count: lines.length })}
        </button>
      )}
    </div>
  );
}

function ResultList({ results }: { results: string[] }) {
  const [all, setAll] = useState(false);
  if (!results.length) return <div className="adv-block"><p className="adv-empty">{t("advanced.noResults")}</p></div>;
  const shown = all ? results : results.slice(0, LIST_LIMIT);
  return (
    <div className="adv-block">
      <ul dir="ltr" className="adv-results">
        {shown.map((line, index) => <li key={index} title={line}>{line}</li>)}
      </ul>
      {results.length > LIST_LIMIT && (
        <button type="button" className="adv-more" aria-expanded={all} onClick={() => setAll((value) => !value)}>
          {all ? t("advanced.showLess") : t("advanced.moreResults", { count: results.length - LIST_LIMIT })}
        </button>
      )}
    </div>
  );
}

function InputOutput({ view }: { view: CallView }) {
  return (
    <div className="adv-block adv-io">
      {view.name && <div><div className="adv-label">{t("toolDetail.tool")}</div><p dir="ltr" className="adv-output" data-testid="tool-name">{view.name}</p></div>}
      <div>
        <div className="adv-label">{t("toolDetail.input")}</div>
        <pre dir="ltr" className="adv-output adv-output-all">{view.input ?? view.target ?? view.verb}</pre>
      </div>
      <div>
        <div className="adv-label">{t("toolDetail.output")}</div>
        {view.output ? <pre dir="ltr" className="adv-output adv-output-all">{view.output}</pre> : <p className="adv-empty">{emptyLine(view)}</p>}
      </div>
      <p className="adv-hint adv-io-hint">{t("toolDetail.previewHint")}</p>
    </div>
  );
}

export type FullOutput = { state: "idle" | "loading" | "done" | "failed"; output?: string };

/** The whole output of a clipped call, fetched while it is open: kept once it arrives, asked again after a failure. */
export function useFullOutput(source: MessageAttachmentContext | undefined, preview: string | undefined): FullOutput {
  const url = source && `/api/threads/${encodeURIComponent(source.threadId)}/messages/${encodeURIComponent(source.messageId)}/tool`;
  const key = url && `${url}#${preview?.length ?? 0}`;
  const [full, setFull] = useState<FullOutput & { key?: string }>({ state: "idle" });
  const have = full.key === key && full.state === "done";
  useEffect(() => {
    if (!url || have) return;
    let current = true;
    const abort = new AbortController();
    setFull({ state: "loading", key });
    api<{ output: string }>(url, { signal: abort.signal })
      .then((body) => { if (current) setFull({ state: "done", key, output: body.output }); })
      .catch(() => { if (current) setFull({ state: "failed", key }); });
    return () => { current = false; abort.abort(); };
  }, [url, key, have]);
  return full.key === key ? full : { state: "idle" };
}
