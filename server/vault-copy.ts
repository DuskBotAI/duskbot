// Deliberate Vault copy between the person's own places. Security: values leave a place only to its owner's own app
// signed in there by cookie (never a paired phone's or a bot's bearer, never loopback), and a copied secret arrives only
// sealed for this server, or plain from this computer's own app over its loopback.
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
const EXPORTS = { max: 30, windowMs: 10 * 60_000 };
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
 *   POST /api/vault-copy/export  { logins?, secrets?, onePassword? }  the chosen items with their values
 *   POST /api/saved-secrets      { label, bots, sealed }              keep one copied secret
 * A Team Cloud has neither.
 */
export function createVaultCopyRoutes(deps: {
  logins: Pick<LoginStore, "get" | "onePasswordToken" | "onePasswordGrants">;
  secrets: Pick<SavedSecretStore, "list" | "movable" | "adopt">;
  sealer: CardSealer;
  botExists(id: string): boolean;
  /** The person's own place, answering the person: a Cloud home, or a server of one person's own from their session. */
  owners(auth: RequestAuth): boolean;
  team?: boolean;
  now?(): number;
}): RouteHandler {
  const now = deps.now ?? Date.now;
  let exports: number[] = [];
  return async ({ req, res, path, method, auth, json, readBody }) => {
    if (path === "/api/saved-secrets" && method === "POST") {
      res.setHeader("cache-control", "no-store");
      if (deps.team) { req.resume(); return json(res, 404, { error: "not found" }); }
      const ownApp = auth.kind === "loopback" && auth.scopes.includes("admin") && auth.trust !== "service";
      if (!ownApp && !deps.owners(auth)) { req.resume(); return json(res, 403, { error: "Only your own app can add to this place's Vault." }); }
      const raw = await readBody(req, 64 * 1024);
      if (!raw || typeof raw !== "object" || Array.isArray(raw)) return json(res, 400, { error: "send { label, bots, sealed }" });
      const label = typeof raw.label === "string" ? raw.label.trim() : "";
      if (!label || label.length > 80) return json(res, 400, { error: "send a label of at most 80 characters" });
      const botsRaw = raw.bots;
      if (!Array.isArray(botsRaw) || !botsRaw.length || botsRaw.length > 200
        || !botsRaw.every((id) => typeof id === "string" && ID.test(id) && deps.botExists(id))) {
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
    if (auth.kind !== "session" || auth.via !== "cookie" || !deps.owners(auth)) {
      req.resume();
      return json(res, 403, { error: "Only your own app, signed in here, can copy Vault items from this place." });
    }
    const at = now();
    exports = exports.filter((when) => at - when < EXPORTS.windowMs);
    if (exports.length >= EXPORTS.max) { req.resume(); return json(res, 429, { error: "Too many copies at once. Try again in a few minutes." }); }
    exports.push(at);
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
