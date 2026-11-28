// Deliberate copy of chosen Vault items between the person's own places (this computer, My Cloud, a server of their
// own), without moving bots. Values travel only through this process: from the source (private handoff on this
// computer, or POST /api/vault-copy/export on a remote owner session) into sealed writes on the destination. No
// automatic two-way sync.
import { botsOnCloud } from "./cloud-logins.mjs";
import { cloudSealer } from "./cloud-seal.mjs";

const record = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const sentence = (value) => (typeof value === "string" && value.trim() ? value.trim().slice(0, 300) : null);
const ID = /^[\w-]{1,128}$/u;

/** Bots a copied item may use on the destination: keep those that exist there; when none do, every bot there. */
export function botsForDestination(source, destBotIds) {
  if (source === "all") return "all";
  const listed = Array.isArray(source) ? source.filter((id) => destBotIds.has(id)) : [];
  if (listed.length) return listed;
  return destBotIds.size ? [...destBotIds] : [];
}

/**
 * Copy chosen items from `source` to `dest`.
 * `source`: `{ kind: "local" | "remote", handoff?, call?, label }`
 * `dest`: `{ kind: "local" | "remote", call, label }` — `call(method, route, body?)` answers `{ ok, status, body }`
 * `items`: `{ logins?: string[], secrets?: string[], onePassword?: boolean }`
 * `localRequest(route, init?)` is this computer's loopback when the destination is local.
 */
export async function copyVaultItems({ source, dest, items, localRequest, handoff, log = () => {} }) {
  if (!record(items) || (!items.logins?.length && !items.secrets?.length && !items.onePassword)) {
    throw new Error("Choose at least one Vault item to copy.");
  }
  if (source.key && dest.key && source.key === dest.key) throw new Error("Pick a different place to copy to.");

  const exported = await readSource(source, items, handoff);
  const destBots = await listBotIds(dest, localRequest);
  if (!destBots.size) throw new Error(`${dest.label} has no bots yet, so nothing could be copied there.`);

  const sealer = dest.kind === "local" ? null : cloudSealer({ call: dest.call });
  const result = { kept: [], failed: [] };

  for (const login of exported.logins ?? []) {
    const bots = botsForDestination(login.bots, destBots);
    const label = login.site || "login";
    if (Array.isArray(bots) && !bots.length) {
      result.failed.push({ kind: "login", label, error: `${dest.label} has no bots that can use this login.` });
      continue;
    }
    try {
      const saved = dest.kind === "local"
        ? await localWrite(localRequest, "POST", "/api/logins", {
          site: login.site, username: login.username, password: login.password,
          ...(login.totp ? { totp: login.totp } : {}), bots, exactHost: login.exactHost === true,
        })
        : await sealer.login(login, { bots, exactHost: login.exactHost === true });
      if (!saved?.ok) result.failed.push({ kind: "login", label, error: refusal(saved, `${dest.label} could not keep this login.`) });
      else result.kept.push({ kind: "login", label });
    } catch (error) {
      result.failed.push({ kind: "login", label, error: sentence(error?.message) ?? `${dest.label} could not keep this login.` });
    }
  }

  for (const secret of exported.secrets ?? []) {
    const bots = botsForDestination(secret.bots, destBots);
    const label = secret.label || "secret";
    const granted = Array.isArray(bots) ? bots : [...destBots];
    if (!granted.length) {
      result.failed.push({ kind: "secret", label, error: `${dest.label} has no bots that can use this secret.` });
      continue;
    }
    try {
      let saved = dest.kind === "local"
        ? await localWrite(localRequest, "POST", "/api/saved-secrets", { label: secret.label, bots: granted, value: secret.value })
        : await sealer.savedSecret(secret, granted);
      // Older places may only know the move route.
      if (!saved?.ok && dest.kind !== "local" && (saved?.status === 404 || saved?.status === 405)) {
        saved = await sealer.vaultSecret(secret, granted);
      }
      if (!saved?.ok) result.failed.push({ kind: "secret", label, error: refusal(saved, `${dest.label} could not keep this secret.`) });
      else result.kept.push({ kind: "secret", label });
    } catch (error) {
      result.failed.push({ kind: "secret", label, error: sentence(error?.message) ?? `${dest.label} could not keep this secret.` });
    }
  }

  if (exported.onePassword) {
    try {
      const saved = dest.kind === "local"
        ? await localWrite(localRequest, "POST", "/api/logins/1password", { token: exported.onePassword.token })
        : await sealer.onePassword(exported.onePassword.token);
      if (!saved?.ok) result.failed.push({ kind: "onepassword", label: "1Password", error: refusal(saved, `${dest.label} could not connect 1Password.`) });
      else {
        result.kept.push({ kind: "onepassword", label: "1Password" });
        for (const [vault, bots] of Object.entries(exported.onePassword.grants ?? {})) {
          if (!ID.test(vault)) continue;
          const granted = botsOnCloud(bots, destBots);
          const patch = dest.kind === "local"
            ? await localWrite(localRequest, "PATCH", `/api/logins/1password/vaults/${encodeURIComponent(vault)}`, { bots: granted })
            : await dest.call("PATCH", `/api/logins/1password/vaults/${encodeURIComponent(vault)}`, { bots: granted });
          if (!patch?.ok && patch?.status !== 404) log(`vault copy: 1Password vault grant failed on ${dest.label} (${patch?.status ?? "no answer"})`);
        }
      }
    } catch (error) {
      result.failed.push({ kind: "onepassword", label: "1Password", error: sentence(error?.message) ?? `${dest.label} could not connect 1Password.` });
    }
  }

  return result;
}

async function readSource(source, items, handoff) {
  if (source.kind === "local") {
    if (!handoff) throw new Error("This computer's Vault could not be read.");
    const out = { logins: [], secrets: [], onePassword: null };
    for (const id of items.logins ?? []) {
      const got = await handoff({ kind: "login", id });
      if (record(got?.login)) out.logins.push(got.login);
    }
    if (items.secrets?.length) {
      const vault = await handoff({ kind: "vault" });
      const labels = new Set((items.secretLabels ?? []).map((label) => String(label).trim().toLowerCase()).filter(Boolean));
      for (const secret of Array.isArray(vault?.vault?.secrets) ? vault.vault.secrets : []) {
        if (labels.has(String(secret.label ?? "").trim().toLowerCase())) out.secrets.push(secret);
      }
    }
    if (items.onePassword) {
      const got = await handoff({ kind: "1password" });
      if (record(got?.onePassword)) out.onePassword = got.onePassword;
    }
    return out;
  }
  const answer = await source.call("POST", "/api/vault-copy/export", {
    ...(items.logins?.length ? { logins: items.logins } : {}),
    ...(items.secrets?.length ? { secrets: items.secrets } : {}),
    ...(items.onePassword ? { onePassword: true } : {}),
  });
  if (!answer?.ok || !record(answer.body)) throw new Error(sentence(answer?.body?.error) ?? `${source.label} did not hand over the Vault items.`);
  return answer.body;
}

async function listBotIds(dest, localRequest) {
  const answer = dest.kind === "local"
    ? await localJson(localRequest, "/api/bots?messages=0")
    : await dest.call("GET", "/api/bots?messages=0");
  const body = dest.kind === "local" ? answer : answer?.body;
  const bots = Array.isArray(body?.bots) ? body.bots : [];
  return new Set(bots.map((bot) => bot?.id).filter((id) => typeof id === "string" && ID.test(id)));
}

async function localJson(localRequest, route) {
  const response = await localRequest(route, { signal: AbortSignal.timeout(30_000) });
  return response.ok ? await response.json() : null;
}

async function localWrite(localRequest, method, route, body) {
  const response = await localRequest(route, {
    method, signal: AbortSignal.timeout(30_000),
    headers: { "content-type": "application/json" }, body: JSON.stringify(body),
  });
  let parsed = null;
  try { parsed = await response.json(); } catch { parsed = null; }
  return { ok: response.ok, status: response.status, body: parsed };
}

function refusal(answer, fallback) {
  return sentence(answer?.body?.error) ?? fallback;
}
