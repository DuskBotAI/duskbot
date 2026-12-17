// Tools that change another bot's setup for the person. The server decides whether this turn and that bot may; a room
// never can, so a room's catalog leaves them out.
import type { ToolCallContext, ToolCallResult } from "./agents-call.ts";
import type { Json } from "./agents-client.ts";

export const BOT_SKILLS_PATH = "/api/internal/bot-skills";
export const BOT_SETUP_TOOL_NAMES: ReadonlySet<string> = new Set(["manage_bot_skills"]);

export async function callBotSetupTool(_name: string, args: Json, context: ToolCallContext): Promise<ToolCallResult> {
  const text = (value: unknown) => (typeof value === "string" && value.trim() ? value : undefined);
  const body = {
    action: args.action,
    forBotId: text(args.for_bot_id),
    ...(text(args.skill_md) ? { skillMd: args.skill_md } : {}),
    ...(text(args.own_skill) ? { ownSkill: String(args.own_skill).trim() } : {}),
    ...(text(args.name) ? { name: String(args.name).trim() } : {}),
  };
  const { ok, body: answer } = await context.client.apiResponse(BOT_SKILLS_PATH, { method: "POST", body: JSON.stringify(body) });
  return ok ? { text: String(answer.text ?? "Done.") } : { text: String(answer.error ?? "That could not be done."), isError: true };
}

export const BOT_SETUP_TOOL_DEFINITIONS = [
  {
    name: "manage_bot_skills",
    description: "On the person's ask: list, install (a SKILL.md as skill_md, or copy own_skill) or enable/disable a skill of ANOTHER of their bots.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        action: { type: "string", enum: ["list", "install", "enable", "disable"] },
        for_bot_id: { type: "string" },
        skill_md: { type: "string" },
        own_skill: { type: "string" },
        name: { type: "string" },
      },
      required: ["action", "for_bot_id"],
    },
  },
];
