import { cloudState, ownCloud } from "./cloud-list.mjs";

/**
 * This computer's screen for a Cloud the session's list says isn't running, so its address is never looked up: it has ended
 * (stopped too; `deleteAt`, when its kept files are deleted; `tier`, the plan it had, to buy it back), its checkout wasn't
 * finished, or its payment has a problem, each named and with Remove from list while its owner may (`removable`); or its
 * setup's step. Null for one that opens.
 */
export function cloudScreen(cloud) {
  const state = cloudState(cloud);
  if (!state) return null;
  if (state === "setup") return { screen: "setup", ...(cloud.setup?.step ? { step: cloud.setup.step } : {}) };
  return { screen: state, name: cloud.name, ...(state === "ended" && cloud.deleteAfter ? { deleteAt: cloud.deleteAfter } : {}),
    ...(state === "payment" && cloud.payment ? { deleteAt: cloud.payment.fixBy, ...(cloud.payment.trial ? { trial: true } : {}), ...(cloud.payment.trialHold ? { trialHold: cloud.payment.trialHold } : {}) } : {}), ...(cloud.removable ? { removable: true } : {}),
    ...(state === "ended" && cloud.tier ? { tier: cloud.tier } : {}) };
}

/** The screen for a place at `origin` that no Cloud of the person's own is at, when exactly one of theirs ended and has no
 * address any more: that Cloud's ended screen (without Remove from list, which acts on My Cloud). Null otherwise. */
export function endedAt(clouds, origin) {
  if (!Array.isArray(clouds) || !origin) return null;
  const own = clouds.filter(ownCloud);
  if (own.some((cloud) => cloud.origin === origin)) return null;
  const ended = own.filter((cloud) => !cloud.origin && cloudState(cloud) === "ended");
  if (ended.length !== 1) return null;
  const { removable: _removable, ...screen } = cloudScreen(ended[0]);
  return screen;
}

/** Buy back the ended Cloud on `screen`: the plan it had, at this app's checkout; the checkout's outcome, or "unsupported"
 * when this app has no such plan to check out (the Cloud page in the browser takes it instead). */
export async function buyBack(screen, client) {
  const tier = screen?.screen === "ended" ? screen.tier ?? null : null;
  if (!tier || !client?.checkout || !client.offer) return "unsupported";
  const offered = await client.offer().catch(() => null);
  if (!offered?.plans?.some((plan) => plan.tier === tier)) return "unsupported";
  return (await client.checkout(tier, "app_lapsed")).outcome;
}
