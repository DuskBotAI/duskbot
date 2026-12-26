import { useContext, useState } from "react";
import type { Card } from "../../../shared/chat-card";
import { CardHostContext, cardHue } from "./card-host";
import { useLiveCard, type LiveCard, type RenderText } from "./card-parts";
import { AnswerLook } from "./AnswerLook";
import { BubbleLook } from "./BubbleLook";
import { TilesLook } from "./TilesLook";
import "./card.css";

export type CardLook = "bubble" | "tiles" | "answer";
export interface LookProps { live: LiveCard; render: RenderText }

const LOOKS = { bubble: BubbleLook, tiles: TilesLook, answer: AnswerLook };
export const CARD_LOOK: CardLook = "bubble";

/** Development only: `localStorage["dusk.cardLook"]` flips the look while one is being chosen. */
function pickedLook(): CardLook {
  if (!import.meta.env.DEV || typeof localStorage === "undefined") return CARD_LOOK;
  const picked = localStorage.getItem("dusk.cardLook");
  return picked && Object.hasOwn(LOOKS, picked) ? (picked as CardLook) : CARD_LOOK;
}

export function ChatCard({ card, dir, renderText }: { card: Card; dir: "rtl" | "ltr"; renderText: RenderText }) {
  const { color } = useContext(CardHostContext);
  const [look] = useState(pickedLook);
  const Look = LOOKS[look];
  const title = card.items.find((item) => item.kind === "title");
  return (
    <div role="group" dir={dir} aria-label={title?.kind === "title" ? title.text : undefined} data-chat-card={look} className="chat-card" style={cardHue(color)}>
      <Look live={useLiveCard(card)} render={renderText} />
    </div>
  );
}
