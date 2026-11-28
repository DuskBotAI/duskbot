import type { ToolCallContext, ToolCallResult } from "./agents-call.ts";
import type { Json } from "./agents-client.ts";

export const MESSENGER_TOOL = "chat_app_bots";
export const MESSENGER_TOOL_PATH = "/api/internal/messengers";

export async function callMessengerTool(_name: string, args: Json, context: ToolCallContext): Promise<ToolCallResult> {
  const { ok, body } = await context.client.apiResponse(MESSENGER_TOOL_PATH, { method: "POST", body: JSON.stringify(args) });
  return ok ? { text: String(body.text ?? "Done.") } : { text: String(body.error ?? "That didn't work. Try again shortly."), isError: true };
}

export const MESSENGER_TOOL_DEFINITION = {
  name: MESSENGER_TOOL,
  description: "Telegram, Discord and SMS (Twilio) for this bot. status: what is connected, who may reach it, who was turned away. connect: Telegram/Discord — bot token the person pasted (leave token out). SMS — accountSid, authToken, phoneNumber (Twilio E.164) and ownerPhone (their E.164; only sender allowed by default). allow / remove_access: name from status, or id (E.164 for SMS). disconnect. send: text to their own chat once claimed; automations alert them with it. Tokens: @BotFather /newbot; Discord Developer Portal → Bot → Reset Token; SMS: Twilio Console SID, Auth Token, number.",
  inputSchema: {
    type: "object",
    additionalProperties: false,
    properties: {
      action: { type: "string", enum: ["status", "connect", "allow", "remove_access", "disconnect", "send"] },
      platform: { type: "string", enum: ["telegram", "discord", "sms"] },
      who: { type: "string", maxLength: 200, description: "allow / remove_access: a name from status, or a numeric id (E.164 for SMS)." },
      text: { type: "string", maxLength: 4000, description: "send: the message." },
      accountSid: { type: "string", maxLength: 64, description: "SMS connect: Twilio Account SID (AC…)." },
      authToken: { type: "string", maxLength: 64, description: "SMS connect: Twilio Auth Token." },
      phoneNumber: { type: "string", maxLength: 20, description: "SMS connect: Twilio number in E.164 (+1…)." },
      ownerPhone: { type: "string", maxLength: 20, description: "SMS connect: owner's phone in E.164; only this number may text until others are allowed." },
    },
    required: ["action"],
  },
};
