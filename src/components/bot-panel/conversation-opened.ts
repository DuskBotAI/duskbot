import { createContext } from "react";

/** Tells a host that keeps its own chat on screen, as the phone does, which conversation was picked in the panel: the
 * bot's, and its thread unless it is still being made. */
export const ConversationOpened = createContext<((botId: string, threadId?: string) => void) | null>(null);
