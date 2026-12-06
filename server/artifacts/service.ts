import { ARTIFACT_ID, type ChatArtifactCard } from "../../shared/artifacts.ts";
import { createArtifactRoutes } from "../routes/artifacts.ts";
import { applyIncludedArtifactsMessage, artifactsAccess, artifactsEnabled, artifactsNotOffered } from "./access.ts";
import { createArtifactsClient } from "./client.ts";

/** Whether a person's message names this artifact: its id as a whole word, which every artifact link carries. An id that is
 * not one is never a pattern, whatever a caller passes. */
export function namesArtifact(text: string | null, artifactId: string): boolean {
  return ARTIFACT_ID.test(artifactId) && !!text && new RegExp(`(?:^|[^a-z0-9])${artifactId}(?![a-z0-9])`, "i").test(text);
}

/** Artifacts bots make at artifacts.dusk.bot: the bot tools' internal route and the desktop's sign-in message. */
export function createArtifacts(options: {
  /** This server's Cloud home configuration, or null on a desktop or any other server. */
  cloudHome: { adminOrigin: string; machineId: string; bootstrapSecret: string } | null;
  /** True for `duskbot serve`: no desktop app hands over a dusk sign-in and there is no Cloud home. */
  selfHosted?: boolean;
  botName(botId: string): string;
  post(botId: string, threadId: string, text: string, card: ChatArtifactCard): string | null;
  exportDir?(botId: string): string;
  /** The text of the person's latest message in a conversation, for the write rule in routes/artifacts.ts. */
  lastAsk?(threadId: string): string | null;
  fetch?: typeof fetch;
}) {
  const client = createArtifactsClient({ access: () => artifactsAccess(options.cloudHome), notOffered: () => artifactsNotOffered(options.cloudHome),
    selfHosted: options.selfHosted === true, ...(options.fetch ? { fetch: options.fetch } : {}) });
  // a Cloud home asks once at start, so a stage without artifacts hides them before any bot tries one
  if (options.cloudHome && artifactsEnabled()) void client.check().catch(() => {});
  const named = (threadId: string, artifactId: string) => namesArtifact(options.lastAsk?.(threadId) ?? null, artifactId);
  const internal = createArtifactRoutes({ client, botName: options.botName, post: options.post, named, ...(options.exportDir ? { exportDir: options.exportDir } : {}) });
  return { client, internal, receive: applyIncludedArtifactsMessage };
}
