import type { ToolCallContext, ToolCallResult } from "./agents-call.ts";
import type { Json } from "./agents-client.ts";

export const DUSK_MANAGE_PATH = "/api/internal/dusk-manage";
export const MANAGE_TOOL_NAMES: ReadonlySet<string> = new Set(["manage_dusk"]);

export async function callManageTool(_name: string, args: Json, context: ToolCallContext): Promise<ToolCallResult> {
  const action = args.action ?? "get";
  if (action !== "get" && action !== "set_bot" && action !== "set_app") return { text: "manage_dusk action is get, set_bot or set_app.", isError: true };
  const changes = args.changes && typeof args.changes === "object" && !Array.isArray(args.changes) ? args.changes : undefined;
  if (action !== "get" && !changes) return { text: `manage_dusk ${action} needs changes: an object of setting names to new values.`, isError: true };
  const bot = typeof args.bot === "string" && args.bot.trim() ? args.bot.trim() : undefined;
  const body = action === "set_app" ? { action, changes } : { action, ...(bot ? { bot } : {}), ...(changes && action === "set_bot" ? { changes } : {}) };
  const { ok, body: answer } = await context.client.apiResponse(DUSK_MANAGE_PATH, { method: "POST", body: JSON.stringify(body) });
  return ok ? { text: String(answer.text ?? "Done.") } : { text: String(answer.error ?? "That could not be changed."), isError: true };
}

export const MANAGE_TOOL_DEFINITIONS = [
  {
    name: "manage_dusk",
    description:
      "Change dusk itself for the person: any of their bots' setup (model, backups, memory, voice, instructions) or the app's settings. get first. Applies at once; say what changed. Permissions, sharing, computers and keys stay theirs.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        action: { type: "string", enum: ["get", "set_bot", "set_app"] },
        bot: { type: "string", description: "A bot's id or name; omit for yourself." },
        changes: { type: "object", description: "Setting names from get, to new values." },
      },
    },
  },
];
