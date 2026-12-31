import { createContext, useMemo, type Dispatch, type ReactNode } from "react";
import type { Action } from "@/state/store";
import type { MausColor } from "@/lib/mascot";
import { mixSrgb, toneForSurface } from "@/lib/color-contrast";
import { bothSchemes, grokFill } from "@/lib/user-bubble-tone";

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

/** Where a card's coloured words stand: on the bot's tint over the chat, or over the card's own fill. */
const GROUND = { light: "#ffffff", dark: "#121212" } as const;
/** The lightest and darkest a skin's thread or a card's fill gets, so words that pass on both ends pass between. */
const FURTHEST = { light: "#d0dad9", dark: "#262626" } as const;
export const CARD_TINT = 0.24;
const WORDS_MIN = 4.5;

function wordsOn(color: MausColor, scheme: "light" | "dark"): string {
  const { button } = grokFill(color, scheme);
  return [GROUND[scheme], FURTHEST[scheme]].reduce((words, ground) => toneForSurface(words, mixSrgb(button, ground, CARD_TINT), WORDS_MIN), button);
}

/** The bot's own colour, as its buttons wear it, and that colour as words that read on its own tint. A grey bot's bubble
 * is as dark as a card's unlit marks at night; its button is near white there, and every other colour has one tone for both. */
export function cardHue(color: MausColor | undefined): Record<string, string> {
  if (!color) return {};
  const light = grokFill(color, "light"), dark = grokFill(color, "dark");
  return { "--card-hue": bothSchemes(light.button, dark.button), "--card-hue-ink": bothSchemes(light.buttonInk, dark.buttonInk), "--card-hue-text": bothSchemes(wordsOn(color, "light"), wordsOn(color, "dark")) };
}
