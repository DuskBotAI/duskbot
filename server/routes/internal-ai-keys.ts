// Security: a pasted key is read from the person's own stored message, never from the tool call, so the model never
// copies it and no answer carries it. Only dispatched inside the internal capability gate, and never reachable from a
// confined turn, so words nobody here wrote can't connect a key or move bots onto one.
import { z } from "zod";

import { MODEL_PROVIDERS, type ModelProviderDef } from "../../shared/model-providers.ts";
import type { ModelSelection } from "../../shared/wire.ts";
import { pastedSecret } from "../host/pasted-secret.ts";
import type { BotRecord, Message } from "../store.ts";
import type { ModelProviderRoutes } from "./model-providers.ts";
import { PASS, type RouteHandler } from "./table.ts";

export const AI_KEYS_PATH = "/api/internal/ai-keys";

/** What moving one bot onto the new key did: on it now, or held because its permissions would have to change first. */
export type KeySwitch = "switched" | "needs_ok" | "failed";

const bodySchema = z.object({
  provider: z.string().trim().min(1).max(96),
  keyName: z.string().trim().max(120).optional(),
  name: z.string().trim().max(80).optional(),
  useFor: z.array(z.string().trim().min(1).max(120)).max(64).optional(),
}).strict();

const plain = (value: string) => value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/** A provider by the name a person gives it: its id, its name or its first word ("MiniMax", "kimi", "groq"). */
export function providerNamed(named: string): ModelProviderDef | undefined {
  const wanted = plain(named).replace(/\b(?:api|key|keys)\b/g, "").trim();
  if (!wanted) return undefined;
  const keyed = MODEL_PROVIDERS.filter((def) => !def.keyless && !def.local && def.section !== "custom");
  return keyed.find((def) => def.id === wanted || plain(def.label) === wanted)
    ?? keyed.find((def) => plain(def.label).split(" ").includes(wanted) || def.words.some((word) => plain(word) === wanted));
}

/** The AI provider a secret's label names when it is a key to chat with ("MiniMax API key", "minimax key 2"), never
 * an environment variable name a program reads (MINIMAX_API_KEY is for code the bot writes). */
export function providerKeyLabel(label: string): ModelProviderDef | undefined {
  if (/^[A-Z][A-Z0-9_]*$/.test(label.trim()) || !/\bkeys?\b/i.test(label)) return undefined;
  return providerNamed(label) ?? plain(label).split(" ").map((word) => /^(?:api|key|keys|my|the|\d+)$/.test(word) ? undefined : providerNamed(word)).find(Boolean);
}

/** The names a pasted key may sit under: "MiniMax API key", "minimax key", "kimi key", or the label the person wrote. */
function keyNames(def: ModelProviderDef, keyName: string | undefined): string[] {
  if (keyName) return [keyName];
  return [...new Set([`${def.label} API key`, `${def.id} key`, ...def.label.split(" ").map((word) => `${word} key`)])];
}

const EVERY = new Set(["all", "all bots", "every bot", "everyone", "all my bots", "everybody"]);
const ME = new Set(["me", "this bot", "you", "yourself", "self"]);

export function createInternalAiKeyRoutes(deps: {
  /** The calling bot and its conversation, as the capability gate found them. */
  caller(): { bot: BotRecord | null; threadId: string };
  requireActive(): void;
  path(threadId: string): readonly Message[];
  bots(): readonly BotRecord[];
  connect: ModelProviderRoutes["connect"];
  switchModel(bot: BotRecord, selection: ModelSelection): KeySwitch;
}): RouteHandler {
  return async ({ req, res, path, method, json, readBody }) => {
    if (method !== "POST" || path !== AI_KEYS_PATH) return PASS;
    const { bot, threadId } = deps.caller();
    if (!bot || bot.hidden) return json(res, 403, { error: "unknown sender" });
    const parsed = bodySchema.safeParse(await readBody(req, 8 * 1024));
    if (!parsed.success) return json(res, 400, { error: "connect_ai_key needs provider, and optionally key_name, name and use_for." });
    const def = providerNamed(parsed.data.provider);
    if (!def) return json(res, 400, { error: `dusk bot doesn't know an AI provider called ${parsed.data.provider}. Use its name as on its website, for example MiniMax, OpenAI or Groq.` });
    const key = pastedSecret(deps.path(threadId), keyNames(def, parsed.data.keyName));
    if (!key) {
      return json(res, 200, { missing: true, text: `No ${def.label} key is in the person's own messages here. Ask them in one short line to paste it in this chat; never send them to Settings or the Vault for it.` });
    }
    const done = await deps.connect(def, { key, ...(parsed.data.name ? { displayName: parsed.data.name } : {}) });
    deps.requireActive();
    if (!done.ok) return json(res, 200, { failed: true, text: `${done.body.error} Nothing was saved. Tell the person in one short line.` });
    const lead = done.already
      ? `That ${def.label} key was already connected as "${done.displayName}"; nothing new was saved.`
      : `Connected the person's ${def.label} key as "${done.displayName}"${done.check === "works" ? ", and it answered a test message" : done.check === "no_credit" ? ", but its account has no credit left, so replies on it will fail until they add some" : ""}.`;
    const never = "Never repeat, quote or confirm the key's value.";
    const wanted = parsed.data.useFor ?? [];
    if (!wanted.length) return json(res, 200, { instanceId: done.instanceId, name: done.displayName, text: `${lead} ${never} To move bots onto it, call connect_ai_key again with use_for.` });
    if (!done.model) return json(res, 200, { instanceId: done.instanceId, name: done.displayName, text: `${lead} ${never} It lists no model yet, so no bot was moved onto it.` });
    const everyone = deps.bots().filter((one) => !one.hidden);
    const targets = new Map<string, BotRecord>();
    const unknown: string[] = [];
    for (const named of wanted) {
      const word = plain(named);
      if (EVERY.has(word)) for (const one of everyone) targets.set(one.id, one);
      else if (ME.has(word)) targets.set(bot.id, bot);
      else {
        const found = everyone.find((one) => plain(one.name) === word || one.id === named);
        if (found) targets.set(found.id, found); else unknown.push(named);
      }
    }
    const selection: ModelSelection = { instanceId: done.instanceId, model: done.model };
    const outcome: Record<KeySwitch, string[]> = { switched: [], needs_ok: [], failed: [] };
    for (const one of targets.values()) {
      const already = one.modelSelection.instanceId === selection.instanceId;
      outcome[already ? "switched" : deps.switchModel(one, selection)].push(one.name);
    }
    const lines = [lead, never];
    if (outcome.switched.length) lines.push(`${list(outcome.switched)} now ${outcome.switched.length === 1 ? "uses" : "use"} it with ${done.model}.`);
    if (outcome.needs_ok.length) lines.push(`${list(outcome.needs_ok)} stayed on ${outcome.needs_ok.length === 1 ? "its" : "their"} current AI: the switch would reset ${outcome.needs_ok.length === 1 ? "its" : "their"} permissions to Ask, which the person confirms by picking "${done.displayName}" in that bot's model menu.`);
    if (outcome.failed.length) lines.push(`${list(outcome.failed)} could not be switched right now; try again once ${outcome.failed.length === 1 ? "it is" : "they are"} free.`);
    if (unknown.length) lines.push(`No bot is called ${list(unknown)}.`);
    lines.push("Tell the person in one or two short lines which bots use it now.");
    return json(res, 200, { instanceId: done.instanceId, name: done.displayName, switched: outcome.switched, needsOk: outcome.needs_ok, failed: outcome.failed, text: lines.join(" ") });
  };
}

function list(names: readonly string[]): string {
  return names.length <= 1 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}
