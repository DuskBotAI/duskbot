// Copy chosen Vault items to another of the person's own places without moving bots. Values leave a place only over an
// owner session (or this computer's private handoff), and arrive sealed for the destination (or plain on this computer's
// loopback). Automatic two-way sync is out of scope; each copy is deliberate.
import { z } from "zod";

import type { LoginBots } from "../shared/logins.ts";
import type { CardSealer } from "./card-seal.ts";
import type { RequestAuth } from "./request-auth.ts";
import { totpAddress, type HandedLogin } from "./login-handoff.ts";
import type { LoginStore } from "./login-store.ts";
import { unsealFields } from "./sealed-fields.ts";
import { SavedSecretsUnavailable, type SavedSecretStore } from "./saved-secrets.ts";
import { VAULT_SECRET_TARGET, type HandedVaultSecret } from "./vault-move.ts";
import { PASS, type RouteHandler } from "./routes/table.ts";

const ID = /^[\w-]{1,128}$/u;
const BOT_ID = /^[\w-]{1,128}$/u;
const exportSchema = z.object({
  logins: z.array(z.string().regex(ID)).max(200).optional(),
  secrets: z.array(z.string().uuid()).max(200).optional(),
  onePassword: z.boolean().optional(),
}).strict();

export type VaultCopyExport = {
  logins: HandedLogin[];
  secrets: HandedVaultSecret[];
  onePassword: { token: string; grants: Record<string, LoginBots> } | null;
};

/** Bots a copied item may use on the destination: keep those that exist there; when none do, every bot there (so the
 * item is usable without moving bots). Empty when the destination has no bots. */
export function botsForDestination(source: LoginBots | readonly string[], destBotIds: ReadonlySet<string>): LoginBots | string[] {
  if (source === "all") return "all";
  const listed = Array.isArray(source) ? source.filter((id) => destBotIds.has(id)) : [];
  if (listed.length) return listed;
  return destBotIds.size ? [...destBotIds] : [];
}

export function exportVaultCopy(deps: {
  logins: Pick<LoginStore, "get" | "onePasswordToken" | "onePasswordGrants">;
  secrets: Pick<SavedSecretStore, "list" | "movable">;
}, asked: { logins?: string[]; secrets?: string[]; onePassword?: boolean }): VaultCopyExport | { error: string } {
  const out: VaultCopyExport = { logins: [], secrets: [], onePassword: null };
  try {
    if (asked.logins?.length) {
      for (const id of asked.logins) {
        const login = deps.logins.get(id);
        if (!login) continue;
        out.logins.push({
          site: login.hosts[0] ?? login.site,
          exactHost: login.exactHost,
          username: login.username,
          password: login.password,
          totp: login.totp ? totpAddress(login.totp) : null,
          bots: login.bots,
        });
      }
    }
    if (asked.secrets?.length) {
      const wanted = new Set(asked.secrets);
      const byId = new Map(deps.secrets.list().map((secret) => [secret.id, secret.label]));
      const labels = new Set([...wanted].flatMap((id) => {
        const label = byId.get(id);
        return label ? [label.trim().toLowerCase()] : [];
      }));
      for (const secret of deps.secrets.movable()) {
        if (labels.has(secret.label.trim().toLowerCase())) out.secrets.push(secret);
      }
    }
    if (asked.onePassword) {
      const token = deps.logins.onePasswordToken();
      if (!token) return { error: "1Password is not connected on this place." };
      out.onePassword = { token, grants: deps.logins.onePasswordGrants() };
    }
  } catch (error) {
    if (error instanceof SavedSecretsUnavailable) return { error: error.message };
    return { error: "The Vault could not be read on this place." };
  }
  return out;
}

/**
 * Deliberate Vault copy between the person's own places:
 *   POST /api/vault-copy/export  { logins?, secrets?, onePassword? }  — owner session only (not loopback)
 *   POST /api/saved-secrets      { label, bots, sealed }              — adopt one (plain on loopback)
 * A Team Cloud has none of these.
 */
export function createVaultCopyRoutes(deps: {
  logins: Pick<LoginStore, "get" | "onePasswordToken" | "onePasswordGrants">;
  secrets: Pick<SavedSecretStore, "list" | "movable" | "adopt">;
  sealer: CardSealer;
  botExists(id: string): boolean;
  owners(auth: RequestAuth): boolean;
  team?: boolean;
}): RouteHandler {
  return async ({ req, res, path, method, auth, json, readBody }) => {
    if (path === "/api/saved-secrets" && method === "POST") {
      res.setHeader("cache-control", "no-store");
      if (deps.team) { req.resume(); return json(res, 404, { error: "not found" }); }
      const raw = await readBody(req, 64 * 1024);
      if (!raw || typeof raw !== "object" || Array.isArray(raw)) return json(res, 400, { error: "send { label, bots, sealed }" });
      const label = typeof raw.label === "string" ? raw.label.trim() : "";
      if (!label || label.length > 80) return json(res, 400, { error: "send a label of at most 80 characters" });
      const botsRaw = raw.bots;
      if (!Array.isArray(botsRaw) || !botsRaw.length || botsRaw.length > 200
        || !botsRaw.every((id) => typeof id === "string" && BOT_ID.test(id) && deps.botExists(id))) {
        return json(res, 400, { error: "Choose bots that exist on this place." });
      }
      const bots = [...new Set(botsRaw as string[])];
      const opened = await unsealFields(raw as Record<string, unknown>, {
        auth, sealer: deps.sealer, purpose: "vault.secret", target: VAULT_SECRET_TARGET(label), fields: ["value"],
      });
      if (!opened.ok) return json(res, opened.status, opened.body);
      const value = typeof opened.body.value === "string" ? opened.body.value : "";
      if (!value || Buffer.byteLength(value) > 4_096) return json(res, 400, { error: "The sealed value is not valid." });
      try {
        return json(res, 200, { secret: deps.secrets.adopt({ label, bots, value }) });
      } catch (error) {
        if (error instanceof SavedSecretsUnavailable) return json(res, 503, { error: error.message });
        console.warn(`vault copy: a secret could not be kept: ${error instanceof Error ? error.name : "error"}`);
        return json(res, 500, { error: "This place could not keep that secret safely." });
      }
    }
    if (path !== "/api/vault-copy/export") return PASS;
    res.setHeader("cache-control", "no-store");
    if (deps.team) { req.resume(); return json(res, 404, { error: "not found" }); }
    if (method !== "POST") { req.resume(); return json(res, 405, { error: "method not allowed" }); }
    if (auth.kind === "loopback" || !deps.owners(auth)) { req.resume(); return json(res, 403, { error: "Only your own app can copy Vault items from this place." }); }
    const raw = await readBody(req, 64 * 1024);
    const body = exportSchema.safeParse(raw);
    if (!body.success) return json(res, 400, { error: "send { logins?, secrets?, onePassword? }" });
    if (!body.data.logins?.length && !body.data.secrets?.length && !body.data.onePassword) {
      return json(res, 400, { error: "Choose at least one Vault item to copy." });
    }
    const exported = exportVaultCopy(deps, body.data);
    if ("error" in exported) return json(res, 503, { error: exported.error });
    return json(res, 200, { v: 1, ...exported });
  };
}
