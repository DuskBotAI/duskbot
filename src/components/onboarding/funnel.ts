// The first-run funnel's order and its AI grid, kept free of React so both can be tested on their own.
import { BEAT_ORDER, type BeatId } from "@/lib/onboarding";
import { freeFallback } from "../../../shared/ai-ranking";

export const FUNNEL_STEPS = BEAT_ORDER;
export type FunnelStep = BeatId;

/** where the bots live: dusk cloud for a run already on its way there (a saved checkout, an account that owns a cloud) */
export type FunnelPath = "mac" | "cloud";

export interface FunnelFacts {
  /** signing in comes right after the hello: this window can sign in and isn't signed in yet (accountDue) */
  account: boolean;
  /** this is the desktop app's own window */
  desktop: boolean;
  /** dusk cloud: its checkout (unless paid), then the AI, then the cloud being made */
  path?: FunnelPath | null;
  /** dusk cloud is paid for: no checkout to go back to */
  paid?: boolean;
  /** the hello screen; false for a server opened from the desktop app, whose person has already met dusk bot there */
  hello?: boolean;
  /** a cloud the desktop app set up, with that computer's bots or chats to move here */
  cloudBring?: boolean;
  /** an AI of the person's own is signed in here: it is connected in the background and the run goes on without the AI
   * step (on a cloud too, where the computer's sign-ins may have arrived already) */
  aiFound?: boolean;
}

/** Whether the first run asks to sign in, right after Get started: where this window can sign in and the person isn't
 * known to be signed in yet (an account handed over from the website, or one from before, goes straight on). Unread
 * counts as signed out, so Get started never skips past it; a replay of the welcome from Settings never asks. */
export function accountDue({ canSignIn, signedIn, replay = false }: { canSignIn: boolean; signedIn: boolean | undefined; replay?: boolean }): boolean {
  return canSignIn && !replay && signedIn !== true;
}

/** The screens this person gets, in order: the hello, signing in (when due), then the one AI choice (free models or a
 * plan they have). On the way to dusk cloud the AI is asked on the cloud's own first run instead, never for this
 * computer. Where the bots live, what other apps hold, the phone and the Mac's permissions are raised in the chat when
 * they are needed. */
export function funnelSteps(facts: FunnelFacts): FunnelStep[] {
  const cloud = facts.desktop && facts.path === "cloud";
  return FUNNEL_STEPS.filter((step) => {
    if (step === "welcome") return facts.hello !== false;
    if (step === "account") return facts.account;
    if (step === "checkout") return cloud && !facts.paid;
    if (step === "making") return cloud;
    if (step === "bring") return Boolean(facts.cloudBring);
    if (step === "ai") return !cloud && !facts.aiFound;
    return true;
  });
}

/** Where Next goes from `at`; null is the chat. */
export function nextStep(steps: readonly FunnelStep[], at: FunnelStep): FunnelStep | null {
  const index = steps.indexOf(at);
  return index >= 0 && index + 1 < steps.length ? steps[index + 1]! : null;
}

/** Back goes one screen back; once dusk cloud is paid for there is nothing behind to go back to. */
export function previousStep(steps: readonly FunnelStep[], at: FunnelStep, { paid = false }: { paid?: boolean } = {}): FunnelStep | null {
  const index = steps.indexOf(at);
  return !paid && index > 0 ? steps[index - 1]! : null;
}

/** dusk cloud is paid for: the account's own Cloud is being made, made, or its payment is linking. */
export function cloudBought(account: { purchase?: unknown; machine?: { status: string }; clouds?: Array<{ primary: boolean; runsOn: string; status: string }> } | null): boolean {
  if (!account) return false;
  if (account.purchase) return true;
  if (account.clouds?.some((entry) => entry.primary && entry.runsOn === "cloud" && (entry.status === "setting_up" || entry.status === "ready"))) return true;
  return account.machine?.status === "provisioning" || account.machine?.status === "ready";
}

/** Team plans run a team's Cloud, never one of the person's own (electron/cloud-team-plan.mjs). */
const TEAM_TIERS = ["team", "business"];
const TRIAL_ON = ["active", "ending", "processing"];

/** The signed-in account has a dusk cloud plan of its own: bought, paid and active, a trial in progress, or a cloud being
 * made. The desktop first run then goes to that cloud's own first run instead of this computer's AI step. */
export function cloudOwned(account: Parameters<typeof cloudBought>[0] & {
  status?: string; entitlement?: { plan: string; status: string; tier?: string }; renewal?: unknown; trial?: { state: string } | null;
} | null): boolean {
  if (account?.status !== "connected") return false;
  if (cloudBought(account)) return true;
  if (account.trial && TRIAL_ON.includes(account.trial.state)) return true;
  const plan = account.entitlement;
  return plan?.plan === "pro" && plan.status === "active" && !(TEAM_TIERS.includes(plan.tier ?? "") && !account.machine);
}

interface AiTileInstance {
  instanceId: string;
  driverKind: string;
  access?: string;
  unknownDriver?: true;
  /** found on this computer and never chosen: the server passes it over until the person picks it */
  found?: true;
  snapshot: { state: string; authenticated?: boolean; freeFallback?: boolean; authenticationUnavailableReason?: string };
}

export type AiTileId = "chatgpt" | "claude" | "grok" | "antigravity" | "cursor" | "copilot" | "openrouter" | "local";

/** The grid's AIs, by what people call them, and the instances that are each one (the first listed wins). */
const TILES: ReadonlyArray<{ id: AiTileId; label: string; ids: readonly string[]; drivers: readonly string[] }> = [
  { id: "chatgpt", label: "ChatGPT", ids: ["chatgpt", "codex"], drivers: ["codex"] },
  { id: "claude", label: "Claude", ids: ["claude"], drivers: [] },
  { id: "grok", label: "Grok", ids: ["grok", "xaiApi"], drivers: ["grokAgent"] },
  { id: "antigravity", label: "Antigravity", ids: ["antigravity", "gemini"], drivers: ["antigravityAgent", "geminiAgent"] },
  { id: "cursor", label: "Cursor", ids: ["cursor"], drivers: ["cursorAgent"] },
  { id: "copilot", label: "GitHub Copilot", ids: ["githubCopilot"], drivers: ["copilotAgent"] },
  { id: "openrouter", label: "OpenRouter", ids: ["openrouter"], drivers: [] },
  { id: "local", label: "Local model", ids: ["openaiCompat"], drivers: [] },
];

/** The grid's eight AIs, in order, by name: the first run always shows all eight, whatever the server lists. */
export const AI_TILES: ReadonlyArray<{ id: AiTileId; label: string }> = TILES.map(({ id, label }) => ({ id, label }));

/** Whether an instance is this card's AI (by its id, else its driver). */
export function tileMatches(id: AiTileId, instance: { instanceId: string; driverKind: string }): boolean {
  const tile = TILES.find((one) => one.id === id);
  return Boolean(tile && (tile.ids.includes(instance.instanceId) || tile.drivers.includes(instance.driverKind)));
}

export interface AiTile<Instance> {
  id: AiTileId;
  label: string;
  instance: Instance;
  /** Every instance that is this AI, best first: the one shown, then the ones a connect falls back to. */
  candidates: Instance[];
}

/** The grid, in its fixed order, with only the AIs this app can connect here (never one whose driver this build lacks). `usable`: whether one can be connected
 * here (a ChatGPT plan sign-in a hosted cloud can't take is passed over for the Codex one). */
export function aiTiles<Instance extends AiTileInstance>(instances: readonly Instance[], ready: (instance: Instance) => boolean,
  usable: (instance: Instance) => boolean = (instance) => !instance.snapshot.authenticationUnavailableReason): AiTile<Instance>[] {
  const tiles: AiTile<Instance>[] = [];
  const known = instances.filter((instance) => !instance.unknownDriver);
  for (const tile of TILES) {
    const byId = tile.ids.map((id) => known.find((instance) => instance.instanceId === id)).filter(Boolean) as Instance[];
    const byDriver = known.filter((instance) => tile.drivers.includes(instance.driverKind) && !byId.includes(instance));
    const candidates = [...byId, ...byDriver];
    // a signed-in one stands for the tile, else the first that can connect here, else the first of its kind
    const instance = candidates.find(ready) ?? candidates.find(usable) ?? candidates[0];
    if (instance) tiles.push({ id: tile.id, label: tile.label, instance, candidates: [instance, ...candidates.filter((other) => other !== instance)] });
  }
  return tiles;
}

/** The grid's card for this AI, so a sign-in elsewhere opens the same connect flow. */
export function aiTileOf(instance: { instanceId: string; driverKind: string }): AiTileId | undefined {
  return TILES.find((one) => one.ids.includes(instance.instanceId) || one.drivers.includes(instance.driverKind))?.id;
}

/** What people call this AI: the grid's name for it ("ChatGPT", not "ChatGPT plan"), else its own. */
export function aiName(instance: { instanceId: string; driverKind: string; displayName: string }): string {
  const tile = TILES.find((one) => one.ids.includes(instance.instanceId) || one.drivers.includes(instance.driverKind));
  return tile && tile.id !== "local" ? tile.label : instance.displayName;
}

/** The AIs found on this computer that the first run connects by itself (marked as the person's own on this computer's
 * server): signed in and ready, never one whose test message went unanswered (the AI step shows that one, with why). */
export function autoConnects<Instance extends { instanceId: string; found?: true }>(instances: readonly Instance[], ready: (instance: Instance) => boolean,
  failed: readonly string[] = []): Instance[] {
  return instances.filter((instance) => instance.found === true && ready(instance) && !failed.includes(instance.instanceId));
}

/** The ready free model, if there is one: a way to start now and connect a better AI later. */
export function freeModel<Instance extends AiTileInstance>(instances: readonly Instance[], ready: (instance: Instance) => boolean): Instance | undefined {
  return instances.find((instance) => ready(instance) && freeFallback(instance));
}
