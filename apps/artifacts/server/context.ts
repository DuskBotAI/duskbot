import type { IncomingMessage, ServerResponse } from "node:http";
import type { ArtifactsConfig } from "./config.ts";
import type { ArtifactService, Viewer } from "./artifacts/service.ts";
import type { LiveTokens } from "./auth/live-token.ts";
import type { SignedIn, Sessions } from "./auth/session.ts";
import type { AccountClient } from "./auth/account-client.ts";
import type { ArtifactsRepo } from "./db/types.ts";
import type { Limiter } from "./rate.ts";
import type { Moderation } from "./moderation/moderation.ts";

/** One request, with its caller resolved lazily: a cookie session, a bot bearer token, or nobody. */
export interface Ctx {
  req: IncomingMessage;
  res: ServerResponse;
  url: URL;
  ipHash: string;
  signedIn(): Promise<SignedIn | null>;
  /** the cookie caller, or anonymous; never reads a bearer token */
  viewer(): Promise<Viewer>;
  /** a cookie mutation: JSON, this site's Origin, and the session's CSRF header */
  mutation(): Promise<{ signedIn: SignedIn; viewer: Viewer }>;
  /** an anonymous-capable mutation (report, view): JSON and this site's Origin, plus CSRF when a session is present */
  sameSite(): Promise<Viewer>;
  /** a bot route: `Authorization: Bearer dusk_ar_…` only, never a cookie */
  bot(): Promise<Viewer>;
  body(maxBytes?: number): Promise<Record<string, unknown>>;
}

export interface Deps {
  config: ArtifactsConfig;
  repo: ArtifactsRepo;
  service: ArtifactService;
  sessions: Sessions;
  liveTokens: LiveTokens;
  limiter: Limiter;
  accounts: AccountClient | null;
  log: (line: string) => void;
  moderation?: Moderation;
}
