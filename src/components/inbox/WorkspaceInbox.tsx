import { useEffect, useState } from "react";
import type { InboxRow } from "../../../shared/inbox";
import type { CardResponse } from "@/lib/card-answer";
import { t } from "@/lib/i18n";
import { InboxQuestionAnswer } from "./InboxQuestionAnswer";
import { headlineOf, matchesSearch, singleQuestion } from "./inbox-answer";
import { askOf, senderLabel } from "./inbox-view";

interface WorkspaceInboxPlace {
  id: string;
  name: string;
  available: boolean;
  rows: InboxRow[];
}

export interface WorkspaceInboxBridge {
  list(): Promise<WorkspaceInboxPlace[]>;
  answer(placeId: string, rowId: string, answer: CardResponse): Promise<boolean>;
  open(placeId: string, rowId: string): Promise<boolean>;
}

function WorkspaceInboxItem({ place, row, bridge, expanded, toggle, settled }: {
  place: WorkspaceInboxPlace;
  row: InboxRow;
  bridge: WorkspaceInboxBridge;
  expanded: boolean;
  toggle(): void;
  settled(): void;
}) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const ask = askOf(row);
  const question = ask === "question" ? singleQuestion(row) : null;

  const answer = async (value: CardResponse, onFailure?: () => void) => {
    if (busy) return;
    setBusy(true);
    setFailed(false);
    if (await bridge.answer(place.id, row.id, value).catch(() => false)) {
      settled();
    } else {
      setBusy(false);
      setFailed(true);
      onFailure?.();
    }
  };
  const open = async () => {
    setBusy(true);
    setFailed(false);
    const opened = await bridge.open(place.id, row.id).catch(() => false);
    setBusy(false);
    if (!opened) setFailed(true);
  };

  return (
    <li className="rounded-lg bg-raised/60" data-workspace-inbox-item>
      <button type="button" className="block w-full space-y-0.5 rounded-lg px-3 py-2 text-start focus-visible:outline-focus"
        aria-expanded={expanded} onClick={toggle}>
        <span className="block text-[12px] text-ink-secondary">{place.name} · {senderLabel(row)}</span>
        <span className="block break-words text-[13px] font-medium text-ink">{headlineOf(row)}</span>
      </button>
      {expanded && (
        <div className="space-y-2 px-3 pb-3">
          <p className="whitespace-pre-wrap break-words text-[13px] text-ink-secondary">{question?.question ?? row.card?.subtitle ?? row.text}</p>
          {question && <InboxQuestionAnswer row={row} question={question} onAnswer={(value, onFailure) => void answer(value, onFailure)} />}
          <div className="flex flex-wrap gap-2">
            {ask === "approval" && (
              <>
                <button type="button" className="ui-button" disabled={busy} onClick={() => void answer({ behavior: "allow" })}>{t("approval.action.allowOnce")}</button>
                <button type="button" className="ui-button" disabled={busy} onClick={() => void answer({ behavior: "deny" })}>{t("approval.action.deny")}</button>
              </>
            )}
            <button type="button" className="ui-button" disabled={busy} onClick={() => void open()}>{t(row.signIn ? "inbox.workspaces.openSignIn" : "inbox.action.openInChat")}</button>
          </div>
          {failed && <p className="text-[12px] text-danger" role="alert">{t("inbox.workspaces.actionFailed")}</p>}
        </div>
      )}
    </li>
  );
}

export function WorkspaceInbox({ query }: { query: string }) {
  const bridge = window.duskDesktop?.workspaces?.inbox;
  const [places, setPlaces] = useState<WorkspaceInboxPlace[]>([]);
  const [version, setVersion] = useState(0);
  const [expanded, setExpanded] = useState<string | null>(null);

  useEffect(() => {
    if (!bridge) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const refresh = async () => {
      try {
        const next = await bridge.list();
        if (active) setPlaces(next);
      } catch {
        if (active) setPlaces([]);
      } finally {
        if (active) timer = setTimeout(refresh, 15_000);
      }
    };
    void refresh();
    return () => { active = false; clearTimeout(timer); };
  }, [bridge, version]);

  if (!bridge || !places.length) return null;
  const missing = places.filter((place) => !place.available).map((place) => place.name);
  const results = places.flatMap((place) => place.rows.filter((row) => matchesSearch(row, query)).map((row) => ({ row, place })))
    .sort((a, b) => b.row.at - a.row.at);

  return (
    <section className="space-y-2 p-2.5" aria-label={t("inbox.workspaces.title")}>
      <h3 className="text-[13px] font-medium text-ink">{t("inbox.workspaces.title")}</h3>
      {results.length > 0 ? (
        <ul className="space-y-1.5">
          {results.map(({ row, place }) => {
            const key = `${place.id}:${row.id}`;
            return <WorkspaceInboxItem key={key} row={row} place={place} bridge={bridge}
              expanded={expanded === key} toggle={() => setExpanded((current) => current === key ? null : key)}
              settled={() => {
                setExpanded((current) => current === key ? null : current);
                setPlaces((current) => current.map((entry) => entry.id === place.id
                  ? { ...entry, rows: entry.rows.filter((one) => one.id !== row.id) } : entry));
                setVersion((value) => value + 1);
              }} />;
          })}
        </ul>
      ) : <p className="text-[13px] text-ink-secondary">{t(query.trim() ? "inbox.noMatch" : "inbox.workspaces.empty")}</p>}
      {missing.length > 0 && <p className="text-[12px] text-ink-secondary">{t("inbox.workspaces.unavailable", { names: missing.join(", ") })}</p>}
    </section>
  );
}
