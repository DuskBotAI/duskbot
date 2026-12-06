import { useEffect, useState } from "react";
import { t } from "@/lib/i18n";
import { usePlaceLook } from "@/lib/place-look";
import { useStore } from "@/state/store";
import { openServerMenu } from "./DesktopWorkspaceSwitcher";
import { PlaceMark } from "./PlaceMark";

type WorkspaceState = Awaited<ReturnType<NonNullable<NonNullable<typeof window.duskDesktop>["workspaces"]>["state"]>>;

/** The place this window shows, as main tells this page: null in a browser, on a remote client, or until main answers. */
export function useWindowPlace(): WorkspaceState | null {
  const [place, setPlace] = useState<WorkspaceState | null>(null);
  useEffect(() => {
    const workspaces = window.duskDesktop?.remoteClient?.active ? undefined : window.duskDesktop?.workspaces;
    if (!workspaces) return;
    let alive = true;
    const read = () => void workspaces.state().then((next) => { if (alive) setPlace(next); }).catch(() => {});
    read();
    const off = workspaces.onChanged?.(read);
    return () => { alive = false; off?.(); };
  }, []);
  return place;
}

/** What the window's top bar calls the place: This computer, My Cloud while it is the window's only home (a team's name
 * on a team's Cloud), else the name it was saved under. */
export function windowPlaceName(place: WorkspaceState, team: string | undefined): string {
  if (place.home) return team || t("cloudSetup.myCloud");
  if (place.local && !place.localPath) return t("rail.thisComputer");
  return place.name;
}

export function windowPlaceMark(place: WorkspaceState, team: string | undefined, color?: unknown): {
  kind: "computer" | "cloud" | "team";
  name: string;
  color: unknown;
} {
  return {
    kind: place.local ? "computer" : place.role ? "team" : "cloud",
    name: windowPlaceName(place, team),
    color: color ?? place.color ?? null,
  };
}

/** The middle of the window frame's top bar: the place on screen, its mark as the rail draws it and its name, quiet. A
 * click opens the Server menu, the window's one way to another place (This computer always in it) now that the framed
 * sidebar has no place button of its own; the rest of the bar still drags the window. */
export function WindowPlaceTitle() {
  const place = useWindowPlace();
  const look = usePlaceLook();
  const { state } = useStore();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  if (!place) return <span aria-hidden="true" />;
  const mark = windowPlaceMark(place, state.config?.team?.name, look?.color);
  const bridge = window.duskDesktop?.workspaces;
  const openMenu = () => {
    if (!bridge || open) return;
    setError(""); setOpen(true);
    void openServerMenu(bridge).catch(() => setError(t("sidebar.switchServerError"))).finally(() => setOpen(false));
  };
  return <div data-window-place className="relative flex min-w-0 justify-center">
    <button type="button" data-window-place-switch aria-label={t("sidebar.switchServer", { name: mark.name })} aria-haspopup="menu" aria-expanded={open}
      onClick={openMenu}
      className="flex h-[22px] min-w-0 cursor-default items-center justify-center gap-1.5 rounded-md px-2 text-[12px] font-medium text-ink-secondary transition-colors hover:bg-ink/[0.07] hover:text-ink aria-expanded:bg-ink/[0.07] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus">
      <PlaceMark place={mark} size={16} />
      <span className="min-w-0 truncate">{mark.name}</span>
    </button>
    {error && <p role="alert" className="absolute left-1/2 top-full z-40 mt-1 w-56 -translate-x-1/2 rounded-md bg-menu px-2 py-1 text-[11px] text-danger shadow-lg">{error}</p>}
  </div>;
}
