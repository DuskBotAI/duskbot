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
  if (room === "collapse") makeRoom();
  showInPanel({ id: card.id, title: card.title, kind: card.kind, version: card.version, ...from });
  return Promise.resolve();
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

/** Links to an artifact a card in this chat shows, by address: a click on one opens it like its card. */
const knownCards = new Map<string, { card: Pick<ChatArtifactCard, "id" | "url" | "title" | "kind" | "version">; from: { botId?: string; threadId?: string } }>();

export function noteArtifactCard(card: Pick<ChatArtifactCard, "id" | "url" | "title" | "kind" | "version">, from: { botId?: string; threadId?: string }): void {
  const url = safeArtifactUrl(card.url);
  if (!url) return;
  const known = knownCards.get(url);
  if (!known || known.card.version <= card.version) knownCards.set(url, { card, from });
}

export function isKnownArtifactLink(href: string | undefined): boolean {
  const url = safeArtifactUrl(href);
  return Boolean(url && knownCards.has(url) && panelBridge());
}

/** True when the link was an artifact's and it opened beside the chat (or in its own window). */
export function openArtifactLink(href: string | undefined): boolean {
  const url = safeArtifactUrl(href);
  const known = url ? knownCards.get(url) : undefined;
  if (!known || !panelBridge()) return false;
  void openArtifactFromChat(known.card, known.from);
  return true;
}
