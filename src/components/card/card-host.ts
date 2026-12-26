import { createContext, useMemo } from "react";
import type { MausColor } from "@/lib/mascot";
import { GROK_BOT_FILLS, grokAccentText } from "@/lib/user-bubble-tone";

export interface CardHost {
  color?: MausColor;
  /** Sends words as the person's next message; absent where a card is only read. */
  send?: (text: string) => void;
}

export const CardHostContext = createContext<CardHost>({});

export function useCardHost(color: MausColor | undefined, send: CardHost["send"]): CardHost {
  return useMemo(() => ({ color, send }), [color, send]);
}

/** The bot's own colour, as its person's bubbles wear it. */
export function cardHue(color: MausColor | undefined): Record<string, string> {
  const fill = color && GROK_BOT_FILLS[color];
  return fill ? { "--card-hue": fill.bubble, "--card-hue-ink": fill.ink, "--card-hue-text": grokAccentText(color) } : {};
}
