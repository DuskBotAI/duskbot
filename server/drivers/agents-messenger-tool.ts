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
  description: "Telegram and Discord bot accounts, an SMS number on the person's own Twilio account, and a chat email address answered from their own connected mailbox, for this bot. status: what is connected, who may reach it, who was turned away. connect: link what the person pasted (leave tokens out; dusk bot takes them from their messages): a BotFather or Discord bot token, or for SMS their Twilio Account SID and Auth Token. allow / remove_access: a person or group by name from status, or by id (a phone number for SMS). disconnect: stop using it. send: text to the person's own chat once claimed; automations and job wake-ups alert them with it. Getting a token: Telegram, message @BotFather with /newbot; Discord, Developer Portal, their app, Bot, Reset Token; SMS, the Twilio Console's home page.",
  inputSchema: {
    type: "object",
    additionalProperties: false,
    properties: {
      action: { type: "string", enum: ["status", "connect", "allow", "remove_access", "disconnect", "send"] },
      platform: { type: "string", enum: ["telegram", "discord", "sms", "email"] },
      who: { type: "string", maxLength: 200, description: "allow / remove_access: a name from status, or a numeric id." },
      text: { type: "string", maxLength: 4000, description: "send: the message." },
      phoneNumber: { type: "string", maxLength: 20, description: "SMS connect: which Twilio number, only when their account has more than one." },
      mailbox: { type: "string", maxLength: 320, description: "Email connect: which connected mailbox replies go from, only when they have more than one." },
    },
    required: ["action"],
  },
};
