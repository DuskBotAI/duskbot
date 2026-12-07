import { Loader2 } from "../icons";
import { t } from "@/lib/i18n";
import { useSavedListWaking } from "@/lib/app-loading";
import { backgroundSyncing, type AppState } from "@/state/store";

/** The top's quiet sync mark; while the saved list waits for its first answer it says the bots are waking up. */
export function SidebarSyncing({ state }: { state: Pick<AppState, "hydrated" | "sync" | "source"> }) {
  const waking = useSavedListWaking(state.source === "saved");
  return <>
    {waking && <span role="status" data-sidebar-waking="" className="me-1.5 min-w-0 truncate text-[12px] leading-4 text-ink-tertiary">{t("app.loading.waking")}</span>}
    {backgroundSyncing(state) && <Loader2 size={12} data-sidebar-syncing className="shrink-0 animate-spin text-ink-tertiary motion-reduce:animate-none" aria-label={waking ? undefined : t("sidebar.syncing")} aria-hidden={waking || undefined} />}
  </>;
}
