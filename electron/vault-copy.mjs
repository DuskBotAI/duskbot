// Deliberate copy of chosen Vault items between the person's own places (this computer, My Cloud, a server of their
// own), without moving bots. Security: values travel only through this process, from the source (this computer's
// private handoff, or POST /api/vault-copy/export over the owner's own sign-in there) into writes sealed for the
// destination (plain only to this computer's own server, over its loopback). A copied item may be used there only by
// the bots it already names that exist there, or by every bot when it was every bot's, and by the bots there the
// person chose in the copy; never more. A saved secret no bot there may use is not copied.
import { botsOnCloud } from "./cloud-logins.mjs";
import { cloudSealer } from "./cloud-seal.mjs";

const record = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const ID = /^[\w-]{1,128}$/u;

/** What a copy reports: labels only, and for each item that did not arrive one plain sentence. */
export async function copyVaultItems({ source, dest, items, localRequest, handoff, log = () => {} }) {
  if (!record(items) || (!items.logins?.length && !items.secrets?.length && !items.onePassword)) {
    throw new Error("Choose at least one Vault item to copy.");
  }
  if (source.key && dest.key && source.key === dest.key) throw new Error("Pick a different place to copy to.");

  const exported = await readSource(source, items, handoff, log);
  const destBots = new Set((await listBots(dest, localRequest)).map((bot) => bot.id));
  const chosen = items.bots === "all" ? "all" : Array.isArray(items.bots) ? items.bots.filter((id) => destBots.has(id)) : [];
  const botsThere = (bots) => {
    const kept = botsOnCloud(bots, destBots);
    return kept === "all" || chosen === "all" ? "all" : [...new Set([...kept, ...chosen])];
  };
  const sealer = dest.kind === "local" ? null : cloudSealer({ call: dest.call });
  const result = { kept: [], failed: [] };
  const write = (method, route, body) => dest.kind === "local" ? localWrite(localRequest, method, route, body) : dest.call(method, route, body);
  const failed = (kind, label, error, why) => {
    log(`vault copy: a ${kind} did not reach ${dest.shown ?? dest.kind} (${why})`);
    result.failed.push({ kind, label, error });
  };
  const why = (answer) => `${answer?.status ?? "no answer"}${typeof answer?.body?.error === "string" ? `: ${answer.body.error.slice(0, 200)}` : ""}`;
  const thrown = (error) => (error instanceof Error ? error.name : "error");

  for (const login of exported.logins ?? []) {
    const label = login.site || "login";
    const bots = botsThere(login.bots);
    const plain = `${dest.label} could not keep this login.`;
    try {
      const saved = dest.kind === "local"
        ? await write("POST", "/api/logins", {
          site: login.site, username: login.username, password: login.password,
          ...(login.totp ? { totp: login.totp } : {}), bots, exactHost: login.exactHost === true,
        })
        : await sealer.login(login, { bots, exactHost: login.exactHost === true });
      if (saved?.ok) result.kept.push({ kind: "login", label });
      else failed("login", label, plain, why(saved));
    } catch (error) { failed("login", label, plain, thrown(error)); }
  }

  for (const secret of exported.secrets ?? []) {
    const label = secret.label || "secret";
    const bots = botsThere(secret.bots);
    const granted = bots === "all" ? [...destBots] : bots;
    const plain = `${dest.label} could not keep this secret.`;
    if (!granted.length) { failed("secret", label, `Choose who can use this secret on ${dest.label}, then copy it again.`, "no bot of its there"); continue; }
    try {
      let saved = dest.kind === "local"
        ? await write("POST", "/api/saved-secrets", { label: secret.label, bots: granted, value: secret.value })
        : await sealer.savedSecret(secret, granted);
      // a place on an older release has only the move's route, which takes a secret only for bots it has
      if (!saved?.ok && dest.kind !== "local" && (saved?.status === 404 || saved?.status === 405)) {
        saved = await sealer.vaultSecret(secret, granted);
      }
      if (saved?.ok) result.kept.push({ kind: "secret", label });
      else failed("secret", label, saved?.status === 404 || saved?.status === 405 ? `Update ${dest.label}, then copy this secret again.` : plain, why(saved));
    } catch (error) { failed("secret", label, plain, thrown(error)); }
  }

  if (exported.onePassword) {
    const plain = `${dest.label} could not connect 1Password.`;
    try {
      const saved = dest.kind === "local"
        ? await write("POST", "/api/logins/1password", { token: exported.onePassword.token })
        : await sealer.onePassword(exported.onePassword.token);
      if (!saved?.ok) failed("onepassword", "1Password", plain, why(saved));
      else {
        result.kept.push({ kind: "onepassword", label: "1Password" });
        for (const [vault, bots] of Object.entries(exported.onePassword.grants ?? {})) {
          if (!ID.test(vault)) continue;
          const patch = await write("PATCH", `/api/logins/1password/vaults/${encodeURIComponent(vault)}`, { bots: botsThere(bots) });
          if (!patch?.ok && patch?.status !== 404) log(`vault copy: a 1Password vault's bots were not set (${why(patch)})`);
        }
      }
    } catch (error) { failed("onepassword", "1Password", plain, thrown(error)); }
  }

  return result;
}

async function readSource(source, items, handoff, log) {
  if (source.kind === "local") {
    const out = { logins: [], secrets: [], onePassword: null };
    try {
      for (const id of items.logins ?? []) {
        const got = await handoff({ kind: "login", id });
        if (record(got?.login)) out.logins.push(got.login);
      }
      if (items.secretLabels?.length) {
        const vault = await handoff({ kind: "vault" });
        const labels = new Set(items.secretLabels.map((label) => String(label).trim().toLowerCase()).filter(Boolean));
        for (const secret of Array.isArray(vault?.vault?.secrets) ? vault.vault.secrets : []) {
          if (labels.has(String(secret.label ?? "").trim().toLowerCase())) out.secrets.push(secret);
        }
      }
      if (items.onePassword) {
        const got = await handoff({ kind: "1password" });
        if (record(got?.onePassword)) out.onePassword = got.onePassword;
      }
    } catch (error) {
      log(`vault copy: this computer's Vault could not be read (${error instanceof Error ? error.name : "error"})`);
      throw new Error("This computer's Vault could not be read. Try again in a moment.");
    }
    return out;
  }
  const answer = await source.call("POST", "/api/vault-copy/export", {
    ...(items.logins?.length ? { logins: items.logins } : {}),
    ...(items.secrets?.length ? { secrets: items.secrets } : {}),
    ...(items.onePassword ? { onePassword: true } : {}),
  }).catch(() => null);
  if (answer?.ok && record(answer.body)) return answer.body;
  log(`vault copy: ${source.kind} did not hand over the items (${answer?.status ?? "no answer"})`);
  if (answer?.status === 401 || answer?.status === 403) throw new Error(`Open ${source.label} in this app and sign in, then try again.`);
  throw new Error(`${source.label} did not hand over the Vault items. Try again in a moment.`);
}

/** The destination's bots, by id and name: who a copy may be for there. */
export async function listBots(dest, localRequest) {
  const answer = dest.kind === "local"
    ? await localWrite(localRequest, "GET", "/api/bots?messages=0")
    : await dest.call("GET", "/api/bots?messages=0").catch(() => null);
  const bots = Array.isArray(answer?.body?.bots) ? answer.body.bots : [];
  return bots.filter((bot) => typeof bot?.id === "string" && ID.test(bot.id))
    .map((bot) => ({ id: bot.id, name: typeof bot.name === "string" ? bot.name.slice(0, 80) : bot.id }));
}

async function localWrite(localRequest, method, route, body) {
  try {
    const response = await localRequest(route, {
      method, signal: AbortSignal.timeout(30_000),
      ...(body === undefined ? {} : { headers: { "content-type": "application/json" }, body: JSON.stringify(body) }),
    });
    let parsed = null;
    try { parsed = await response.json(); } catch { parsed = null; }
    return { ok: response.ok, status: response.status, body: parsed };
  } catch {
    return null;
  }
}
