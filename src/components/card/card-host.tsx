import { createContext, useMemo, type Dispatch, type ReactNode } from "react";
import type { Action } from "@/state/store";
import type { MausColor } from "@/lib/mascot";
import { GROK_BOT_FILLS, grokAccentText } from "@/lib/user-bubble-tone";

export interface CardHost {
  color?: MausColor;
  /** Sends words as the person's next message; absent where a card is only read. */
  send?: (text: string) => void;
}

export const CardHostContext = createContext<CardHost>({});

/** The chat its cards answer to: a bot's own, or a room. `canSend` false draws a card's buttons as words. */
export function CardChat({ color, botId, groupId, threadId, canSend, dispatch, children }: {
  color?: MausColor; botId?: string; groupId?: string; threadId: string; canSend: boolean; dispatch: Dispatch<Action>; children: ReactNode;
}) {
  const host = useMemo<CardHost>(() => ({
    color,
    send: !canSend ? undefined
      : groupId ? (text) => dispatch({ type: "sendGroup", groupId, threadId, text })
      : botId ? (text) => dispatch({ type: "send", botId, threadId, text }) : undefined,
  }), [color, botId, groupId, threadId, canSend, dispatch]);
  return <CardHostContext value={host}>{children}</CardHostContext>;
}

/** The bot's own colour, as its person's bubbles wear it. */
export function cardHue(color: MausColor | undefined): Record<string, string> {
  const fill = color && GROK_BOT_FILLS[color];
  return fill ? { "--card-hue": fill.bubble, "--card-hue-ink": fill.ink, "--card-hue-text": grokAccentText(color) } : {};
}
