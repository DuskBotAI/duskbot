import { ARTIFACT_ID, type ChatArtifactCard } from "../../shared/artifacts.ts";
import { createArtifactRoutes } from "../routes/artifacts.ts";
import { applyIncludedArtifactsMessage, artifactsAccess, artifactsEnabled, artifactsNotOffered, HOME_RECHECK_MS, onArtifactsOfferChange, requestDesktopAccess } from "./access.ts";
import { createArtifactsClient } from "./client.ts";
import type { ServerLink } from "./server-link.ts";

/** Whether a person's message names this artifact: its id as a whole word, which every artifact link carries. An id that is
 * not one is never a pattern, whatever a caller passes. */
export function namesArtifact(text: string | null, artifactId: string): boolean {
  return ARTIFACT_ID.test(artifactId) && !!text && new RegExp(`(?:^|[^a-z0-9])${artifactId}(?![a-z0-9])`, "i").test(text);
}

/** What the harness does when artifacts start or stop being offered here: send every app the config again, so the pane,
 * the chat card and the bot tools show or hide without a reload. */
export function resendConfig(broadcast: (frame: Record<string, unknown>) => void, configStatus: () => object): () => void {
  return () => broadcast({ kind: "config", ...configStatus() });
}

/** Artifacts bots make at artifacts.dusk.bot: the bot tools' internal route and the desktop's sign-in message. */
export function createArtifacts(options: {
  /** This server's Cloud home configuration, or null on a desktop or any other server. */
  cloudHome: { adminOrigin: string; machineId: string; bootstrapSecret: string } | null;
  /** True for `duskbot serve`: no desktop app hands over a dusk sign-in and there is no Cloud home. */
  selfHosted?: boolean;
  /** A self-hosted server's own link to its owner's account (server-link.ts); only read when `selfHosted`. */
  serverLink?: ServerLink | null;
  botName(botId: string): string;
  post(botId: string, threadId: string, text: string, card: ChatArtifactCard): string | null;
  exportDir?(botId: string): string;
  /** The text of the person's latest message in a conversation, for the write rule in routes/artifacts.ts. */
  lastAsk?(threadId: string): string | null;
  /** The artifacts whose cards are in a conversation, oldest first, for share_artifact's gate. */
  chatArtifacts?(threadId: string): Array<{ id: string; title: string }>;
  fetch?: typeof fetch;
  /** Artifacts just became offered here, or stopped being: the apps' config should be sent again. */
  offerChanged?(): void;
  /** For tests: how a Cloud home waits before asking again. */
  setTimer?(fn: () => void, ms: number): void;
}) {
  // only a desktop's harness has a main process to ask (Electron's utility-process parentPort)
  const desktop = !options.cloudHome && options.selfHosted !== true && Boolean((process as NodeJS.Process & { parentPort?: unknown }).parentPort);
  const serverLink = !options.cloudHome && options.selfHosted === true ? options.serverLink ?? null : null;
  const client = createArtifactsClient({ access: () => artifactsAccess(options.cloudHome, serverLink), notOffered: () => artifactsNotOffered(options.cloudHome),
    selfHosted: options.selfHosted === true, ...(serverLink ? { serverRefused: (grant: string) => serverLink.refused(grant) } : {}), ...(options.fetch ? { fetch: options.fetch } : {}), ...(desktop ? { refreshAccess: () => requestDesktopAccess() } : {}) });
  if (options.offerChanged) onArtifactsOfferChange(options.offerChanged);
  // a Cloud home asks at start, so a stage without artifacts hides them before any bot tries one, then every few minutes,
  // so turning them on or off at the account service reaches it without a restart
  if (options.cloudHome && artifactsEnabled()) {
    const later = options.setTimer ?? ((fn: () => void, ms: number) => { setTimeout(fn, ms).unref?.(); });
    // a held token answers without a request, so asking while artifacts are on costs one mint an hour
    const ask = async () => {
      await client.check().catch(() => false);
      later(() => void ask(), HOME_RECHECK_MS);
    };
    void ask();
  }
  const named = (threadId: string, artifactId: string) => namesArtifact(options.lastAsk?.(threadId) ?? null, artifactId);
  const internal = createArtifactRoutes({ client, botName: options.botName, post: options.post, named, ...(options.chatArtifacts ? { chatArtifacts: options.chatArtifacts } : {}), ...(options.exportDir ? { exportDir: options.exportDir } : {}) });
  return { client, internal, receive: applyIncludedArtifactsMessage, serverLink,
    /** A self-hosted server with no working link: the apps offer to link it rather than to sign in. */
    linkNeeded: () => options.selfHosted === true && !options.cloudHome && !serverLink?.access() };
}
