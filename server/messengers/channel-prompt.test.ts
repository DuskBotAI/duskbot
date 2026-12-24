import { describe, expect, it } from "vitest";
import { channelPrompt } from "./channel-prompt.ts";

describe("channelPrompt", () => {
  it("tells a Telegram, Discord or SMS turn how replies read there, and says nothing in the app's own chats", () => {
    expect(channelPrompt("telegram")).toContain("You are replying in Telegram: no tables");
    expect(channelPrompt("discord")).toContain("You are replying in Discord");
    expect(channelPrompt("discord")).toContain("Wrap a bare link in <>");
    expect(channelPrompt("sms")).toContain("You are replying by SMS");
    expect(channelPrompt("email")).toContain("You are replying by email");
    expect(channelPrompt(null)).toBe("");
  });
});
