// A self-hosted server's own link to its owner's dusk account, for artifacts. The owner's signed-in desktop app asks the
// account service for this server's grant (`dusk_ag_`) and hands it over on the owner-only PUT /api/artifacts/link; the
// server then mints its own short-lived `dusk_ar_` tokens with it, the way a Cloud home does, so its bots save artifacts
// with every app closed. Security: the grant is kept only in this file (0600), never sent to a client, an engine or a
// frame; the account service holds only its digest and replaces it when the server is linked again.
import { randomBytes } from "node:crypto";
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { artifactsServiceUrl } from "./access.ts";

export const ARTIFACTS_SERVER_LINK_PATH = "/api/cloud/desktop/services/artifacts/server";
export const ARTIFACTS_SERVER_TOKEN_PATH = "/api/cloud/artifacts/server-token";
export const ARTIFACT_SERVER_GRANT = /^dusk_ag_[A-Za-z0-9_-]{43}$/;
export const SERVER_KEY = /^[A-Za-z0-9_-]{16,64}$/;
const ACCOUNT_ID = /^[A-Za-z0-9_-]{1,128}$/;

export interface ServerLinkRecord { v: 1; server: string; link: { origin: string; grant: string; account: string; at: number; refused?: true } | null }
export type ServerLinkStatus = { server: string; linked: boolean; account: string | null; refused: boolean };

function valid(value: unknown): value is ServerLinkRecord {
  const v = value as ServerLinkRecord | null;
  if (!v || typeof v !== "object" || v.v !== 1 || typeof v.server !== "string" || !SERVER_KEY.test(v.server)) return false;
  if (v.link === null) return true;
  const l = v.link;
  return !!l && typeof l === "object" && artifactsServiceUrl(l.origin) === l.origin && typeof l.grant === "string" && ARTIFACT_SERVER_GRANT.test(l.grant)
    && typeof l.account === "string" && ACCOUNT_ID.test(l.account) && Number.isSafeInteger(l.at);
}

/** `file`: where the link lives (DATA_DIR/artifacts-link.json). A missing or damaged file is no link, with a new key. */
export function createServerLink(file: string, options: { now?: () => number; onChange?: () => void } = {}) {
  const now = options.now ?? Date.now;
  let record: ServerLinkRecord;
  try {
    const loaded: unknown = JSON.parse(readFileSync(file, "utf8"));
    record = valid(loaded) ? loaded : { v: 1, server: randomBytes(18).toString("base64url"), link: null };
  } catch {
    record = { v: 1, server: randomBytes(18).toString("base64url"), link: null };
  }
  let saved = false;
  const save = () => {
    mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
    writeFileSync(`${file}.tmp`, JSON.stringify(record), { mode: 0o600 });
    renameSync(`${file}.tmp`, file);
    saved = true;
  };
  const changed = (apply: () => void) => {
    const before = JSON.stringify(record);
    apply();
    if (JSON.stringify(record) === before) return;
    save();
    try { options.onChange?.(); } catch (error) { console.warn(`artifacts: could not tell the apps the server link changed: ${error instanceof Error ? error.message : String(error)}`); }
  };
  return {
    /** What the owner's app reads to decide whether to link: never the grant. */
    status(): ServerLinkStatus {
      if (!saved) save();
      return { server: record.server, linked: !!record.link && !record.link.refused, account: record.link?.account ?? null, refused: record.link?.refused === true };
    },
    /** The account service's address and this server's grant, or null when it has none or the grant was refused. */
    access(): { tokenUrl: string; grant: string; server: string } | null {
      const link = record.link;
      return link && !link.refused ? { tokenUrl: `${link.origin}${ARTIFACTS_SERVER_TOKEN_PATH}`, grant: link.grant, server: record.server } : null;
    },
    /** True once stored; false when the input is not a link. */
    set(input: { origin: unknown; grant: unknown; account: unknown }): boolean {
      const origin = artifactsServiceUrl(input.origin);
      if (!origin || typeof input.grant !== "string" || !ARTIFACT_SERVER_GRANT.test(input.grant) || typeof input.account !== "string" || !ACCOUNT_ID.test(input.account)) return false;
      changed(() => { record = { ...record, link: { origin, grant: input.grant as string, account: input.account as string, at: now() } }; });
      return true;
    },
    /** The account service refused the grant (the account was deleted, or the server was linked again elsewhere). */
    refused(grant: string): void {
      if (record.link?.grant !== grant || record.link.refused) return;
      changed(() => { record = { ...record, link: { ...record.link!, refused: true } }; });
    },
  };
}
export type ServerLink = ReturnType<typeof createServerLink>;
