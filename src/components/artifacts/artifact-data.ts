import type { ChatArtifactCard, ShareLevel } from "../../../shared/artifacts";
import type { CloudWebHandoffResult } from "../../../electron/cloud-account.mjs";
import { openExternalLink } from "@/lib/app-links";
import { t } from "@/lib/i18n";
import { makeRoom, panelBridge, roomBeside, showInPanel } from "./panel-state";

export type { ChatArtifactCard, ShareLevel };

const SHARE_KEY = {
  private: "artifacts.share.private", invited: "artifacts.share.invited", link: "artifacts.share.link", public: "artifacts.share.public",
} as const satisfies Record<ShareLevel, string>;

export const shareLabel = (level: ShareLevel) => t(SHARE_KEY[level] ?? SHARE_KEY.private);

/** The meta line's parts, with no time: the version, and the change word a narrow card drops ("Version 3" already says it). */
export function artifactMetaParts(card: Pick<ChatArtifactCard, "change" | "version">): Array<{ text: string; spare?: true }> {
  return [{ text: t("artifacts.version", { n: card.version }) }, { text: t(card.change === "updated" ? "documents.updated" : "artifacts.created"), spare: true }];
}

/** "Version 3 · Updated", "Version 1 · Created". */
export function artifactMetaLine(card: Pick<ChatArtifactCard, "change" | "version">): string {
  return artifactMetaParts(card).map(part => part.text).join(" · ");
}

const HEADING_MAX = 48;
/** CommonMark: a backslash before any ASCII punctuation stands for that character. */
const MARKDOWN_ESCAPE = /\\([!-/:-@[-`{-~])/g;

/**
 * A doc's opening lines for the card, without the title it already shows. The lines come with their markdown removed, so
 * a short line with no closing punctuation is read as a heading.
 */
export function peekLines(card: Pick<ChatArtifactCard, "title" | "lines">): Array<{ text: string; heading: boolean }> {
  // an edited doc can come back with markdown's backslash escapes (\[Product Name\]): the peek shows the text they stand for
  const lines = (card.lines ?? []).map((line) => line.replace(MARKDOWN_ESCAPE, "$1"));
  if (lines[0] && lines[0].trim().toLowerCase() === card.title.trim().toLowerCase()) lines.shift();
  return lines.map((text) => ({ text, heading: text.length <= HEADING_MAX && !/[.!?:;,…)"”]$/.test(text.trim()) }));
}

/** The card's link, only when it is a web page: https anywhere, http only on this computer for development. */
export function safeArtifactUrl(url: string | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol === "https:") return parsed.href;
    if (parsed.protocol === "http:" && (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1" || parsed.hostname.endsWith(".localhost"))) return parsed.href;
  } catch {}
  return null;
}

function desktopOpener(desktop: Window["duskDesktop"]): ((page: "artifacts", artifactId: string) => Promise<CloudWebHandoffResult>) | null {
  if (!desktop || desktop.remoteClient?.active) return null;
  return desktop.cloudAccount?.openPage ?? null;
}

/** Its own window on the desktop (signed in through main); anywhere else its link. */
export async function openArtifactWindow(id: string, desktop: Window["duskDesktop"] = window.duskDesktop): Promise<void> {
  await desktopOpener(desktop)?.("artifacts", id).catch(() => null);
}

/** The desktop app opens the artifact signed in through main; anywhere else, or when that does not open it, its link. */
export async function openArtifact(
  card: Pick<ChatArtifactCard, "id" | "url">,
  desktop: Window["duskDesktop"] = window.duskDesktop,
  openLink: (url: string) => Promise<void> = openExternalLink,
): Promise<void> {
  const open = desktopOpener(desktop);
  if (open) {
    const result = await open("artifacts", card.id).catch(() => null);
    if (result && "opened" in result && result.opened) return;
  }
  const url = safeArtifactUrl(card.url);
  if (url) await openLink(url).catch(() => {});
}

/**
 * An artifact opens beside the conversation, at the asked version, on a desktop with the panel: the bot's panel or the
 * inbox is put away when that makes room. Only a window too narrow even then opens it in its own window. Elsewhere it
 * opens as `openArtifact` does.
 */
export function openArtifactFromChat(card: Pick<ChatArtifactCard, "id" | "url" | "title" | "kind" | "version">, from: { botId?: string; threadId?: string } = {}): Promise<void> {
  if (!panelBridge()) return openArtifact(card);
  const room = roomBeside();
  if (room === "none") return openArtifact(card);
  makeRoom(room);
  showInPanel({ id: card.id, title: card.title, kind: card.kind, version: card.version, ...from });
  return Promise.resolve();
}

/** Asks the desktop app to link this server to its dusk account now; false where there is no app to ask (a browser, the
 * phone) or nothing was linked. */
export async function linkThisServer(desktop: Window["duskDesktop"] = window.duskDesktop): Promise<boolean> {
  const link = desktop?.artifactsLink?.now;
  if (!link) return false;
  const answer = await link().catch(() => null);
  return (answer?.linked ?? 0) > 0;
}

let leaveSettings: (() => void) | null = null;

/** What closes Settings, so an artifact opened from its list is not left under it (the app's panel registers it). */
export function setSettingsCloser(fn: (() => void) | null): void {
  leaveSettings = fn;
}

/** A row of the Artifacts list opens beside the chat at its latest version, Settings closing over it when it docks. */
export function openListedArtifact(a: Pick<ChatArtifactCard, "id" | "url" | "title" | "kind"> & { head: number }): Promise<void> {
  if (panelBridge() && roomBeside() !== "none") leaveSettings?.();
  return openArtifactFromChat({ id: a.id, url: a.url, title: a.title, kind: a.kind, version: a.head });
}

/** Artifacts cards in this chat shows, by id: a link to one opens it like its card, with its title and kind. */
const knownCards = new Map<string, { card: Pick<ChatArtifactCard, "id" | "url" | "title" | "kind" | "version">; from: { botId?: string; threadId?: string } }>();

export function noteArtifactCard(card: Pick<ChatArtifactCard, "id" | "url" | "title" | "kind" | "version">, from: { botId?: string; threadId?: string }): void {
  if (!safeArtifactUrl(card.url)) return;
  const known = knownCards.get(card.id);
  if (!known || known.card.version <= card.version) knownCards.set(card.id, { card, from });
}

const ARTIFACT_HOSTS = new Set(["artifacts.dusk.bot", "artifacts-preview.dusk.bot"]);
const ARTIFACT_PATH = /^\/[ap]\/(a[a-z0-9]{21})\/?$/;

/**
 * The artifact a link points at, and the version it names (0: the latest): an artifacts.dusk.bot page, or the artifacts
 * app on this computer for development. Any other address is null.
 */
export function artifactLinkTarget(href: string | undefined): { id: string; version: number } | null {
  const url = safeArtifactUrl(href);
  if (!url) return null;
  const parsed = new URL(url);
  if (parsed.protocol === "https:" && !ARTIFACT_HOSTS.has(parsed.hostname)) return null;
  const id = ARTIFACT_PATH.exec(parsed.pathname)?.[1];
  if (!id) return null;
  const v = Number(new URLSearchParams(parsed.hash.slice(1)).get("v") ?? parsed.searchParams.get("v"));
  return { id, version: Number.isInteger(v) && v > 0 ? v : 0 };
}

/** A link that opens beside the chat on this desktop instead of in the browser. */
export function isArtifactLink(href: string | undefined): boolean {
  return Boolean(artifactLinkTarget(href) && panelBridge());
}

/**
 * True when the link was an artifact's and it opened beside the chat (or in its own window), signed in as this app's
 * account. One a card here shows opens like that card; any other opens by its address, named by `seen.title`.
 */
export function openArtifactLink(href: string | undefined, seen: { title?: string; botId?: string; threadId?: string } = {}): boolean {
  const target = artifactLinkTarget(href);
  if (!target || !panelBridge()) return false;
  const known = knownCards.get(target.id);
  const { title, ...from } = seen;
  const card = known
    ? { ...known.card, ...(target.version ? { version: target.version } : {}) }
    : { id: target.id, url: safeArtifactUrl(href)!, title: title?.trim() || t("artifacts.live.untitled"), kind: "doc" as const, version: target.version };
  void openArtifactFromChat(card, known ? { ...from, ...known.from } : from);
  return true;
}
