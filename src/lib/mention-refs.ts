// The @ list's rows for things rather than bots: documents and artifacts made in this chat, other chats, and files on
// the computer the bot runs on.
import { useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { api } from "@/state/api";
import { StoreContext, type Message } from "@/state/store";
import type { ThreadRefCandidate } from "./thread-refs";
import { refPicksFor } from "./mention-picks";
import { fileRefLabel, messageRefKey, type MessageRef, type ReferenceFile } from "../../shared/references";

export type RefSection = "made" | "chats" | "files";

export interface RefChoice {
  value: MessageRef;
  section: RefSection;
  /** The row's second line. */
  detail?: string;
}

const MADE_SHOWN = 4;
const CHATS_SHOWN = 3;
const FILES_SHOWN = 4;
const FILES_DELAY_MS = 150;

const matches = (label: string, query: string) => !query || label.toLowerCase().includes(query);

/** The documents and artifacts the visible messages carry, newest first, each once. */
export function madeInChat(messages: readonly Pick<Message, "document" | "artifact">[]): RefChoice[] {
  const seen = new Set<string>();
  const made: RefChoice[] = [];
  for (const message of [...messages].reverse()) {
    const value: MessageRef | null = message.document
      ? { kind: "document", id: message.document.id, botId: message.document.botId, label: message.document.title }
      : message.artifact ? { kind: "artifact", id: message.artifact.id, label: message.artifact.title } : null;
    if (!value || seen.has(messageRefKey(value)) || !value.label.trim()) continue;
    seen.add(messageRefKey(value));
    made.push({ value, section: "made" });
  }
  return made;
}

/** A query that already starts with a finished tag ("@Nova hello") is the message going on, not a search. */
export function queryAfterTag(query: string, names: readonly string[]): boolean {
  const lower = query.toLowerCase();
  return names.some((name) => name && lower.startsWith(`${name.toLowerCase()} `));
}

export function refChoices({ query, made, threads, threadId, files }: {
  query: string;
  made: readonly RefChoice[];
  threads: readonly ThreadRefCandidate[];
  threadId: string;
  files: readonly ReferenceFile[];
}): RefChoice[] {
  const wanted = query.trim().toLowerCase();
  const chats = threads
    .filter((thread) => thread.threadId !== threadId && thread.title.trim() && thread.title.trim() !== "New thread" && !/^\d+$/.test(thread.title.trim()) && matches(thread.title, wanted))
    .sort((a, b) => (b.activeAt ?? 0) - (a.activeAt ?? 0))
    .slice(0, CHATS_SHOWN)
    .map((thread): RefChoice => ({ value: { kind: "thread", threadId: thread.threadId, label: thread.title.trim() }, section: "chats", detail: thread.botName }));
  return [
    ...made.filter((choice) => matches(choice.value.label, wanted)).slice(0, MADE_SHOWN),
    ...chats,
    ...files.slice(0, FILES_SHOWN).map((file): RefChoice => ({ value: { kind: "file", path: file.path, label: file.name || fileRefLabel(file.path) }, section: "files", detail: file.folder })),
  ];
}

/** Files the bot's folders hold for `query`, asked of the server while the @ list is open. */
export function useReferenceFiles(threadId: string, query: string | null): ReferenceFile[] {
  const [answer, setAnswer] = useState<{ key: string; files: ReferenceFile[] }>({ key: "", files: [] });
  const key = query === null ? "" : `${threadId}\n${query.trim()}`;
  useEffect(() => {
    if (query === null || !threadId) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      api<{ files?: ReferenceFile[] }>(`/api/threads/${encodeURIComponent(threadId)}/reference-files?q=${encodeURIComponent(query.trim())}`, { signal: controller.signal })
        .then((found) => setAnswer({ key, files: Array.isArray(found.files) ? found.files : [] }))
        .catch(() => setAnswer({ key, files: [] }));
    }, FILES_DELAY_MS);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [key]);
  // the last answer stays while the next is on its way, so the rows do not blink out between keys
  return query === null || !answer.key.startsWith(`${threadId}\n`) ? [] : answer.files;
}

type Request = { threadId: string; ref: MessageRef; at: number };
let request: Request | null = null;
const listeners = new Set<() => void>();

/** A card's @ action: the composer of `threadId` writes the card's tag into its draft. */
export function mentionInComposer(threadId: string, ref: MessageRef): void {
  request = { threadId, ref, at: Date.now() };
  for (const listener of listeners) listener();
}

export function useMentionRequest(threadId: string): Request | null {
  const current = useSyncExternalStore((listener) => { listeners.add(listener); return () => listeners.delete(listener); }, () => request, () => null);
  return current?.threadId === threadId ? current : null;
}

/** The composer's half of @ for things: the picks of one draft, and the rows the open @ list adds for `query`. */
export function useRefMentions({ draftId, threadId, query, messages, names, threads }: {
  draftId: string;
  threadId: string;
  /** The open @ list's query; null while it is closed. */
  query: string | null;
  messages: readonly Pick<Message, "document" | "artifact">[] | undefined;
  /** Bots' names: a query that runs past one is the message going on. */
  names: readonly string[];
  threads: readonly ThreadRefCandidate[];
}) {
  const offered = useRefsOffered();
  const picks = refPicksFor(draftId);
  const labels = picks.labels();
  const made = useMemo(() => madeInChat(messages ?? []), [messages]);
  const searching = offered.refs && query !== null && !queryAfterTag(query, [...names, ...labels, ...made.map((one) => one.value.label)]) ? query : null;
  const files = useReferenceFiles(threadId, offered.files ? searching : null);
  const choices = useMemo(() => searching === null ? [] : refChoices({ query: searching, made, threads, threadId, files })
    .map((ref) => ({ id: `ref:${messageRefKey(ref.value)}`, name: ref.value.label, ref })), [searching, made, threads, threadId, files]);
  const gate = useRef<EnterGate>({ moved: false, rowsWhenTyped: false });
  const enterGate = useMemo(() => ({
    /** The person changed the text; `rowsShown`: the @ list showed rows as they typed it. */
    typed: (rowsShown: boolean) => { gate.current = { moved: false, rowsWhenTyped: rowsShown }; },
    moved: () => { gate.current = { ...gate.current, moved: true }; },
    takes: (choice: { ref?: RefChoice } | undefined) => enterTakesRow(choice, gate.current),
  }), []);
  return { picks, labels, choices, enterGate };
}

type EnterGate = { moved: boolean; rowsWhenTyped: boolean };

/** Rows that arrive from the server after a key (files) never take Enter by themselves: Enter picks one only once the
 * person moved the selection, or when the list already showed rows as they typed. Otherwise Enter sends, as it did. */
export function enterTakesRow(choice: { ref?: RefChoice } | undefined, gate: EnterGate): boolean {
  return choice?.ref?.section !== "files" || gate.moved || gate.rowsWhenTyped;
}

/** What this server reads with @: nothing on an older server, or drawn outside any store; files only for its owner
 * or an admin. */
export function useRefsOffered(): { refs: boolean; files: boolean } {
  const references = useContext(StoreContext)?.state.config?.references;
  return { refs: Boolean(references), files: references?.files === true };
}

/** Runs `insert` once for each card @ pressed while this chat's composer is mounted. */
export function useCardMention(threadId: string, insert: (ref: MessageRef) => void): void {
  const request = useMentionRequest(threadId);
  const handled = useRef(request?.at);
  useEffect(() => {
    if (!request || handled.current === request.at) return;
    handled.current = request.at;
    insert(request.ref);
  }, [request?.at]);
}
