import { useEffect, useState } from "react";
import { openChatLink } from "@/components/ThreadRefs";
import { connectAppLinkId, openConnectApps } from "@/components/connect-apps/open";
import { openThread, type Action, type AppState, type ThreadTarget } from "@/state/store";
import { openInbox } from "@/state/inbox";

export function useExternalChatLinks(state: AppState, dispatch: (action: Action) => void): void {
  const [link, setLink] = useState<string | null>(null);
  useEffect(() => window.duskDesktop?.onChatLink?.(setLink), []);
  useEffect(() => {
    if (!link || !state.hydrated) return;
    setLink(null);
    if (state.appSettingsOpen) dispatch({ type: "toggleAppSettings", open: false });
    if (state.shortcutsOpen) dispatch({ type: "toggleShortcuts", open: false });
    const appId = connectAppLinkId(link);
    if (appId) openConnectApps({ kind: "detail", id: appId });
    else openChatLink(dispatch, link, state);
  }, [link, state, dispatch]);
}

/** A click on a notification main showed brought this page up, maybe a page just loaded for it. */
export function useDesktopNotificationOpens(state: AppState, dispatch: (action: Action) => void): void {
  const [target, setTarget] = useState<(ThreadTarget & { messageId?: string; inboxRowId?: string }) | null>(null);
  useEffect(() => window.duskDesktop?.desktopNotifications?.onOpen(setTarget), []);
  useEffect(() => {
    if (!target || !state.hydrated) return;
    setTarget(null);
    openThread(dispatch, target, state);
    if (target.messageId) dispatch({ type: "focusMessage", threadId: target.threadId, messageId: target.messageId });
    if (target.inboxRowId) openInbox({ reading: target.inboxRowId });
  }, [target, state, dispatch]);
}
