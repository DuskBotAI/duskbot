import type { MessengerPlatform } from "../../shared/messengers.ts";

const TELEGRAM = " You are replying in Telegram: no tables or headers, one item per line with a label; two or three short messages at most; a choice goes on tap-to-answer buttons, never a numbered list to type back; files go as attachments.";
const SMS = " You are replying by SMS: plain text only, no markdown, no tables or headers; keep each reply under a few short sentences (about 300 characters when you can); number choices 1. 2. 3. so the person can reply with a digit; never send secrets or long pastes.";
const EMAIL = " You are replying by email from the person's own mailbox, as one reply to their message: plain text, no markdown tables or headers, no greeting or sign-off; number choices 1. 2. 3. so they can answer by reply. Only they get it; mail anyone else with the email tools, whose sends go through their review.";

/** How a reply reads in the chat app this turn's conversation lives in; empty in the app's own chats. */
export function channelPrompt(platform: MessengerPlatform | null): string {
  if (platform === "telegram") return TELEGRAM;
  if (platform === "discord") return TELEGRAM.replace("Telegram", "Discord") + " Wrap a bare link in <> so it does not expand.";
  if (platform === "sms") return SMS;
  if (platform === "email") return EMAIL;
  return "";
}
