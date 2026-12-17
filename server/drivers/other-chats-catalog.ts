// session_search's other-bots part: only in the catalog of a bot whose person let it read other bots' chats; every other
// catalog leaves the sentence and the bot property out.
export const OTHER_CHATS = " You may also read other bots' chats and the rooms they are in, read-only: pass bot when another bot's chat or room likely holds what this request needs (what the person told it or decided there, what it found), never by habit. Read it yourself instead of asking that bot or the person.";

export function withoutOtherChats<T extends { description: string; inputSchema: { properties: Record<string, unknown> } }>(tool: T): T {
  const properties = Object.fromEntries(Object.entries(tool.inputSchema.properties).filter(([key]) => key !== "bot"));
  return { ...tool, description: tool.description.replace(OTHER_CHATS, ""), inputSchema: { ...tool.inputSchema, properties } };
}
