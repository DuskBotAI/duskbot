import { cn } from "@/lib/cn";
import { devToolsShown } from "@/lib/bots-elsewhere";
import { artifactsLinkNeeded } from "@/lib/feature-flags";
import { t } from "@/lib/i18n";
import { useStore } from "@/state/store";
import { AppWindow, PencilLine } from "../../icons";
import { FileKindIcon } from "../bot-panel/FileKindIcon";
import { VersionRun } from "./VersionRun";
import type { Message } from "@/state/store";
import { artifactFailure, type ArtifactLive } from "./artifact-live";
import { linkThisServer } from "./artifact-data";

/** How the live row shows that work is under way. "sheen": the working line's sheen on its word; "breathe": the icon
 * tile breathes and the words stay still. Dev builds pick with localStorage "dusk-artifact-live" ("sheen" | "breathe"). */
export type ArtifactLiveLook = "sheen" | "breathe";
export const ARTIFACT_LIVE_LOOK: ArtifactLiveLook = "sheen";

export function artifactLiveLook(): ArtifactLiveLook {
  if (!devToolsShown()) return ARTIFACT_LIVE_LOOK;
  try {
    const picked = localStorage.getItem("dusk-artifact-live");
    return picked === "sheen" || picked === "breathe" ? picked : ARTIFACT_LIVE_LOOK;
  } catch {
    return ARTIFACT_LIVE_LOOK;
  }
}

const SHELL = "w-full max-w-md rounded-[18px] bg-(--chat-card) p-1";

function KindTile({ kind, breathing = false }: { kind: ArtifactLive["kind"]; breathing?: boolean }) {
  return (
    <span data-artifact-tile="" className={cn("flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-ink/[0.05] text-ink-secondary", breathing && "artifact-live-breathe")}>
      {kind === "doc" ? <FileKindIcon name="page.md" /> : kind === "app" ? <AppWindow size={18} aria-hidden="true" /> : <PencilLine size={18} aria-hidden="true" />}
    </span>
  );
}

const untitled = (kind: ArtifactLive["kind"]) => t(kind === "doc" ? "artifacts.live.newDoc" : kind === "app" ? "artifacts.live.newApp" : "artifacts.live.untitled");

/** What the write has reached: a doc's heading, else the lines so far, else nothing yet. */
function progressWords(draft: ArtifactLive): string | null {
  if (draft.section) return draft.section;
  if (draft.lines && draft.lines > 1) return t("artifacts.live.lines", { count: new Intl.NumberFormat().format(draft.lines) });
  return null;
}

/** The card an artifact write becomes, drawn while the bot writes it: same place, same size, so the card takes over in place. */
export function ArtifactLiveRow({ draft, look = artifactLiveLook() }: { draft: ArtifactLive; look?: ArtifactLiveLook }) {
  const verb = t(draft.action === "update" ? "artifacts.live.updating" : "artifacts.live.writing");
  const title = draft.title ?? untitled(draft.kind);
  const progress = progressWords(draft);
  return (
    <div data-artifact-live={draft.action} data-artifact-live-look={look} className={cn("artifact-live-in @container relative", SHELL)}>
      <span role="status" className="sr-only">{`${verb} ${title}`}</span>
      <span aria-hidden="true" className="flex min-w-0 items-start gap-2.5 px-2.5 py-2">
        <KindTile kind={draft.kind} breathing={look === "breathe"} />
        <span className="flex min-w-0 flex-1 flex-col">
          <span dir="auto" data-artifact-title className={cn("line-clamp-2 max-w-full self-start break-words text-[14px] font-medium leading-5", draft.title ? "text-ink" : "text-ink-tertiary")}>{title}</span>
          <span data-artifact-meta className="flex min-w-0 items-center gap-x-1.5">
            {draft.action === "update" && draft.version !== undefined && <VersionRun count={draft.version} max={12} className="artifact-live-run me-0.5 @max-[25rem]:hidden" />}
            <span className="flex min-w-0 items-center text-[12px] leading-[18px] text-ink-tertiary">
              <span data-artifact-live-verb="" className={cn("shrink-0", look === "sheen" && "artifact-live-sheen")}>{verb}</span>
              {progress && <span dir="auto" data-artifact-live-progress="" className="min-w-0 truncate whitespace-pre tabular-nums">{` · ${progress}`}</span>}
            </span>
          </span>
        </span>
      </span>
    </div>
  );
}

/** A save that did not go through: the card's place says so once, with one way to try again. */
export function ArtifactFailedRow({ message, transcript, running, botId, threadId }: { message: Message; transcript: readonly Message[]; running: boolean; botId?: string; threadId?: string }) {
  const { state, dispatch } = useStore();
  const failure = artifactFailure(message, transcript, running);
  if (!failure) return null;
  // a self-hosted server not linked to the account yet: the desktop app links it, then the bot is asked again
  const unlinked = artifactsLinkNeeded(state.config), linkable = unlinked && Boolean(window.duskDesktop?.artifactsLink);
  const heading = failure.title ? t("artifacts.failed.title", { title: failure.title }) : t(failure.action === "update" ? "artifacts.failed.untitledUpdate" : "artifacts.failed.untitledCreate");
  const ask = failure.title ? t("artifacts.failed.retryAsk", { title: failure.title }) : t("artifacts.failed.retryAskUntitled");
  const send = botId ? () => dispatch({ type: "send", botId, threadId, text: ask }) : undefined;
  const retry = send && linkable ? () => void linkThisServer().then((linked) => { if (linked) send(); }) : send;
  return (
    <div data-artifact-failed={failure.action} className={cn("@container relative", SHELL)}>
      <span className="flex min-w-0 items-start gap-2.5 px-2.5 py-2">
        <KindTile kind={failure.kind} />
        <span className="flex min-w-0 flex-1 flex-col">
          <span dir="auto" className="line-clamp-2 max-w-full self-start break-words text-[14px] font-medium leading-5 text-ink">{heading}</span>
          <span className="text-[12px] leading-[18px] text-ink-tertiary">{t(unlinked ? "artifacts.failed.notLinked" : failure.action === "update" ? "artifacts.failed.updated" : "artifacts.failed.created")}</span>
        </span>
        {retry && (
          <button type="button" onClick={retry} className="dusk-press mt-1 inline-flex h-7 shrink-0 items-center rounded-full bg-ink/[0.07] px-3 text-[13px] font-medium leading-5 text-ink transition-[background-color] duration-(--dusk-duration-normal) ease-(--dusk-ease-out) hover:bg-ink/[0.11] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
            {t(linkable ? "artifacts.failed.link" : "artifacts.failed.retry")}
          </button>
        )}
      </span>
    </div>
  );
}
