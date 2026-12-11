import { useEffect, useRef } from "react";
import { chatInFront } from "@/lib/chat-in-front";
import type { Action, AppState } from "./store";

/** A chat opened from the saved list before the server answered (a notification tap, the chat open when the app closed)
 * was opened with the saved copy's read state. When the server's snapshot says it is unread, it is opened again quietly
 * from that snapshot, so the read goes out and its New line is drawn where the server says. */
export function useReadOnArrival(state: Pick<AppState, "source" | "selectedId" | "bots" | "groups">, dispatch: (action: Action) => void): void {
  const before = useRef(state.source);
  const { source, selectedId, bots, groups } = state;
  useEffect(() => {
    const was = before.current;
    before.current = source;
    if (was !== "saved" || source !== "fresh" || !selectedId || !chatInFront()) return;
    const unread = bots.find((bot) => bot.id === selectedId)?.unread || groups.find((group) => group.id === selectedId)?.unread;
    if (unread) dispatch({ type: "select", id: selectedId, quiet: true });
  }, [source, selectedId, bots, groups, dispatch]);
}
