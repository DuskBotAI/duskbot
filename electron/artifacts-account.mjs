// The account service's artifacts answers for this app's sign-in, checked before anything uses them. Neither the token
// nor the grant is ever kept on disk here.

const loopback = (url) => url.protocol === "http:" && (["127.0.0.1", "localhost", "[::1]"].includes(url.hostname) || url.hostname.endsWith(".localhost"));
const answered = async (ask) => {
  try { return await ask(); } catch (error) { if (error?.status === 404) return null; throw error; }
};

/** This sign-in's own short-lived artifacts token (`dusk_ar_`, about an hour) for the local server
 * (electron/included-artifacts.mjs), or null when there is no sign-in (`post` null) or artifacts are off (404).
 * Security: the service must be https, or loopback while the account service itself is. */
export async function artifactsToken(post, origin) {
  if (!post) return null;
  const result = await answered(() => post("services/artifacts", { capabilities: ["share"] }));
  if (result === null) return null;
  let target = null;
  try { target = typeof result?.url === "string" ? new URL(result.url) : null; } catch { target = null; }
  const safe = target && (target.protocol === "https:" || (loopback(target) && loopback(new URL(origin))));
  if (result?.cloudContractVersion !== 1 || !safe || typeof result.token !== "string" || !/^dusk_ar_[A-Za-z0-9_-]+\.[A-Za-z0-9_-]{86}$/.test(result.token) || !Number.isSafeInteger(result.expiresAt)) {
    throw new Error("Invalid Cloud artifacts response.");
  }
  return { url: target.origin, token: result.token, expiresAt: result.expiresAt };
}

/** A new artifacts grant (`dusk_ag_`) for one of the person's own servers, by the key it keeps, with the account
 * service's origin and the account it is for; null when there is no sign-in or artifacts are off. Security: it goes
 * straight to that server (electron/artifacts-server-link.mjs), only for this sign-in's own account. */
export async function artifactsServerGrant(post, origin, accountId, server, name) {
  if (!post || !accountId) return null;
  const result = await answered(() => post("services/artifacts/server", { server, name: String(name ?? "").slice(0, 80) }));
  if (result === null) return null;
  if (result?.cloudContractVersion !== 1 || typeof result.grant !== "string" || !/^dusk_ag_[A-Za-z0-9_-]{43}$/.test(result.grant) || result.account !== accountId) {
    throw new Error("Invalid Cloud artifacts link response.");
  }
  return { origin, grant: result.grant, account: result.account };
}
