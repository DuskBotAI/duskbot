// What a bot may change in dusk for its owner: its own and the owner's other bots' setup, and the app's settings. Each
// change goes through the route the app's own Settings save with (the same validation and side effects), as the
// machine's owner, and only on a turn owner-control.ts lets through.
import type { IncomingMessage, ServerResponse } from "node:http";
import { z } from "zod";

import { MAX_BACKUPS } from "../own-models.ts";
import { peerAllowed } from "../peer-roster.ts";
import type { RequestAuth } from "../request-auth.ts";
import type { BotRecord } from "../store.ts";
import { dispatchRoutes, PASS, ROUTES } from "../routes/table.ts";
import { DUSK_MANAGE_PATH } from "../drivers/agents-manage-tool.ts";

/** Security: what the owner sees in a bot's settings, minus every permission, sharing, reach, send, computer and
 * credential field. A bot never widens what another bot (or itself) may do or reach this way. */
export const MANAGED_BOT_FIELDS = [
  "name", "title", "description", "soul", "color", "replyStyle", "voice", "speakReplies", "voiceNotes", "notifications",
  "modelSelection", "keepThreadModels", "fallback", "helperModel", "limitMode", "compactAt", "freshSession", "cacheKeepWarm",
  "memoryEnabled", "memoryUpkeep", "suggestions", "browser", "xResearch", "recordBrowserSteps", "cwd", "section", "pinned", "hidden",
] as const;

/** Security: app settings with no key, sign-in, safety, audit, computer or billing in them. */
export const MANAGED_APP_FIELDS = [
  "defaultModelSelection", "newBots", "automaticRecovery", "cacheKeepWarm", "language", "computerName", "talkingStyle", "spokenProgress", "rooms", "context", "memory", "features",
] as const;
const FEATURE_FIELDS: ReadonlySet<string> = new Set([
  "skillAuthoring", "showToolCalls", "browser", "llmThreadTitles", "quickUpdates", "smartSetupChoices", "autoRecall", "skillsLibrary",
  "roomMemoryCapture", "parallelRoomJobs", "suggestions", "suggestionsPerDay", "routineWakeAgain", "routinePendingOnce",
]);

const changes = z.record(z.string(), z.unknown());
const bodySchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("get"), bot: z.string().max(128).optional() }).strict(),
  z.object({ action: z.literal("set_bot"), bot: z.string().max(128).optional(), changes }).strict(),
  z.object({ action: z.literal("set_app"), changes }).strict(),
]);

export interface RouteAnswer { status: number; body: unknown }
export interface Engine { instanceId: string; displayName: string; snapshot: { state: string }; models: unknown; capabilities?: { effortLevels?: readonly string[] } }

export interface DuskManageDeps {
  bot(id: string): BotRecord | undefined;
  bots(): readonly BotRecord[];
  /** owner-control.ts's answer for this turn; `writesInstructions` for a change to a SOUL. */
  refusal(botId: string, threadId: string, writesInstructions?: boolean): string | null;
  /** A workspace move or restore holds every change. */
  frozen(): boolean;
  route(path: string, method: "PATCH", body: Record<string, unknown>): Promise<RouteAnswer>;
  config(): Record<string, unknown>;
  engines(): Promise<readonly Engine[]>;
  decided(row: { threadId: string; botId: string; botName: string; tool: string; summary: string }): void;
}

const OWNER: RequestAuth = { kind: "loopback", scopes: ["admin", "client"] };

/** One request through the app's own routes, as the machine's owner; the answer is captured, never sent anywhere. */
export async function ownerRoute(path: string, method: "PATCH", body: Record<string, unknown>): Promise<RouteAnswer> {
  let answered: RouteAnswer | null = null;
  const res = { headersSent: false, writableEnded: false, setHeader() {}, getHeader() { return undefined; } } as unknown as ServerResponse;
  const req = { headers: {}, method, url: path } as unknown as IncomingMessage;
  try {
    const handled = await dispatchRoutes(ROUTES, { req, res, url: new URL(`http://127.0.0.1${path}`), path, method, auth: OWNER,
      json: ((_res: unknown, status: number, sent: unknown) => { answered = { status, body: sent }; }) as never, readBody: (async () => body) as never });
    if (!handled) return { status: 404, body: { error: "not found" } };
  } catch (error) {
    return { status: Number((error as { status?: unknown }).status) || 500, body: { error: error instanceof Error ? error.message.slice(0, 300) : "could not save" } };
  }
  return answered ?? { status: 500, body: { error: "could not save" } };
}

const errorOf = (answer: RouteAnswer): string => {
  const error = (answer.body as { error?: unknown } | null)?.error;
  return typeof error === "string" && error.trim() ? error.slice(0, 300) : "That could not be changed.";
};
const shown = (value: unknown): string => value === undefined ? "default" : JSON.stringify(value).slice(0, 200);
const snapshot = (record: Record<string, unknown>, keys: readonly string[]) => Object.fromEntries(keys.map((key) => [key, shown(record[key])]));

function engineLines(engines: readonly Engine[]): string {
  return engines.map((engine) => {
    const options = (engine.models as { options?: Array<{ id?: unknown }> } | null)?.options ?? [];
    const ids = options.map((option) => option.id).filter((id): id is string => typeof id === "string").slice(0, 24);
    const effort = engine.capabilities?.effortLevels?.length ? `; effort ${engine.capabilities.effortLevels.join("/")}` : "";
    return `- ${engine.displayName} (instanceId ${engine.instanceId}, ${engine.snapshot.state}): ${ids.join(", ") || "its default model"}${effort}`;
  }).join("\n");
}

export function createDuskManage(deps: DuskManageDeps) {
  const named = (from: BotRecord, raw: string | undefined): BotRecord | string => {
    const wanted = raw?.trim();
    if (!wanted || wanted === from.id) return from;
    // Security: a bot others can see is changed only by one they can see too, so no words cross between audiences.
    const reachable = (bot: BotRecord) => bot.id === from.id || peerAllowed({ visibility: from.visibility }, bot);
    const byId = deps.bot(wanted);
    if (byId) return reachable(byId) ? byId : `@${byId.name} is seen by different people than you, so change it in its own settings.`;
    const matches = deps.bots().filter((bot) => reachable(bot) && bot.name.trim().toLowerCase() === wanted.toLowerCase());
    if (matches.length === 1) return matches[0]!;
    return matches.length ? `${matches.length} bots are named "${wanted}": pass the id from list_bots.` : `No bot "${wanted}": pass an id from list_bots.`;
  };

  async function describe(target: BotRecord): Promise<string> {
    const record = target as unknown as Record<string, unknown>;
    const settings = MANAGED_BOT_FIELDS.filter((field) => field !== "keepThreadModels").map((field) => `${field}: ${shown(record[field])}`).join("\n");
    return `@${target.name} (id ${target.id}):\n${settings}\n\nfallback takes a list, up to ${MAX_BACKUPS} of {"instanceId", "model"}; [] is no backup, null the default.\nEngines and models for modelSelection {instanceId, model, effort}:\n${engineLines(await deps.engines())}`;
  }

  function appListing(): string {
    const config = deps.config();
    return MANAGED_APP_FIELDS.map((field) => `${field}: ${shown(config[field])}`).join("\n")
      + `\n\nfeatures you may set: ${[...FEATURE_FIELDS].join(", ")}. Theme, font and language of the screens: app_settings.`;
  }

  return {
    async internal(ctx: { method: string; path: string; res: ServerResponse; json: (res: ServerResponse, status: number, body: unknown) => void; botId: string; threadId: string; readBody: () => Promise<unknown> }): Promise<typeof PASS | void> {
      if (ctx.path !== DUSK_MANAGE_PATH) return PASS;
      if (ctx.method !== "POST") return ctx.json(ctx.res, 405, { error: "method not allowed" });
      const parsed = bodySchema.safeParse(await ctx.readBody());
      if (!parsed.success) return ctx.json(ctx.res, 400, { error: "manage_dusk takes action get (bot), set_bot (bot, changes) or set_app (changes)." });
      const from = deps.bot(ctx.botId);
      if (!from) return ctx.json(ctx.res, 403, { error: "unknown sender" });
      const body = parsed.data;
      if (body.action === "get") {
        if (body.bot === undefined) return ctx.json(ctx.res, 200, { text: `${appListing()}\n\n${await describe(from)}` });
        const target = named(from, body.bot);
        return typeof target === "string" ? ctx.json(ctx.res, 404, { error: target }) : ctx.json(ctx.res, 200, { text: await describe(target) });
      }
      const keys = Object.keys(body.changes);
      const refused = deps.refusal(from.id, ctx.threadId, body.action === "set_bot" && keys.includes("soul"));
      if (refused) return ctx.json(ctx.res, 403, { error: refused });
      if (deps.frozen()) return ctx.json(ctx.res, 409, { error: "dusk bot is moving or restoring this workspace; try again when it is done." });
      if (!keys.length) return ctx.json(ctx.res, 400, { error: "changes is empty: name the settings to change." });
      if (body.action === "set_app") {
        const off = keys.filter((key) => !(MANAGED_APP_FIELDS as readonly string[]).includes(key));
        const features = body.changes.features;
        const offFeatures = features && typeof features === "object" && !Array.isArray(features) ? Object.keys(features).filter((key) => !FEATURE_FIELDS.has(key)) : [];
        if (off.length || offFeatures.length) {
          return ctx.json(ctx.res, 403, { error: `Not changeable by a bot: ${[...off, ...offFeatures.map((key) => `features.${key}`)].join(", ")}. Keys, sign-in, safety, billing and computer settings stay with the person in Settings.` });
        }
        const before = snapshot(deps.config(), keys);
        const answer = await deps.route("/api/config", "PATCH", body.changes);
        if (answer.status < 200 || answer.status >= 300) return ctx.json(ctx.res, answer.status, { error: errorOf(answer) });
        const summary = keys.map((key) => `${key}: ${before[key]} -> ${shown(deps.config()[key])}`).join("; ");
        deps.decided({ threadId: ctx.threadId, botId: from.id, botName: from.name, tool: "manage_dusk", summary: `app: ${summary}` });
        return ctx.json(ctx.res, 200, { text: `Changed the app's settings (${summary}). Tell the person in one line.` });
      }
      const target = named(from, body.bot);
      if (typeof target === "string") return ctx.json(ctx.res, 404, { error: target });
      const off = keys.filter((key) => !(MANAGED_BOT_FIELDS as readonly string[]).includes(key));
      if (off.length) {
        return ctx.json(ctx.res, 403, { error: `Not changeable by a bot: ${off.join(", ")}. Permissions, sharing, who it talks to, what it sends, its computer and its keys stay with the person in its settings.` });
      }
      const before = snapshot(target as unknown as Record<string, unknown>, keys);
      const answer = await deps.route(`/api/bots/${encodeURIComponent(target.id)}`, "PATCH", body.changes);
      if (answer.status < 200 || answer.status >= 300) return ctx.json(ctx.res, answer.status, { error: errorOf(answer) });
      const after = (deps.bot(target.id) ?? target) as unknown as Record<string, unknown>;
      const summary = keys.filter((key) => key !== "keepThreadModels").map((key) => `${key}: ${before[key]} -> ${shown(after[key])}`).join("; ");
      deps.decided({ threadId: ctx.threadId, botId: from.id, botName: from.name, tool: "manage_dusk", summary: `@${target.name}: ${summary}` });
      return ctx.json(ctx.res, 200, { text: `Changed @${target.name} (${summary}). It applies from its next turn. Tell the person in one line.` });
    },
  };
}
