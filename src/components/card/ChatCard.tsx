import { useContext, useState, type CSSProperties, type ReactNode } from "react";
import { isFigure, type Card, type CardItem } from "../../../shared/chat-card";
import { CardHostContext, cardHue } from "./card-host";
import { firstMeeting } from "./card-memory";
import { Chart, Compare, Days, Figure, Gauge, Key, LiveCardProvider, Plan, Row, Score, sideBySide, Slider, Steps, StepsDone, useLiveCard, Words, type ItemOf, type LiveCard, type RenderText } from "./card-parts";
import "./card.css";

/** One card from docs/chat-cards.md: rows of parts in the reply's own bubble, led by the thing its template is about, and
 * what the person could say back waiting on their side. */
export function ChatCard({ card, memoryKey, open = false, dir, renderText }: {
  card: Card; memoryKey: string; open?: boolean; dir: "rtl" | "ltr"; renderText: RenderText;
}) {
  const { color } = useContext(CardHostContext);
  const live = useLiveCard(card, memoryKey, dir === "rtl", renderText);
  const [fresh] = useState(() => firstMeeting(memoryKey));
  const title = card.items.find((item) => item.kind === "title");
  const keys = card.items.flatMap((item) => (item.kind === "button" ? [item.text] : []));
  const parts = layOut(live, open);
  return (
    <LiveCardProvider value={live}>
      <div role="group" dir={dir} aria-label={title?.kind === "title" ? title.text : undefined} data-chat-card={card.template} data-fresh={fresh || undefined} data-no-press=""
        className="chat-card" style={cardHue(color)}>
        {parts.length > 0 && <div className="ck-bubble" data-slim={card.template === "choices" || undefined}>{parts.map((part, index) => <div key={index} className="ck-part" style={{ "--n": index } as CSSProperties}>{part}</div>)}</div>}
        {keys.length > 0 && <div className="ck-keys" data-alone={parts.length === 0 || undefined}>{keys.map((text, index) => <Key key={index} text={text} />)}</div>}
      </div>
    </LiveCardProvider>
  );
}

const TOGETHER: Partial<Record<CardItem["kind"], string>> = { step: "steps", event: "plan", day: "days", fact: "facts", result: "facts", progress: "progress" };

/** The card's items as the parts it draws, in the order written; only a calculator's answer moves, to the top. */
function layOut(live: LiveCard, open: boolean): ReactNode[] {
  const { card, answer } = live;
  const title = card.items[0]?.kind === "title" ? card.items[0] : undefined;
  const shown = card.items.filter((item) => item.kind !== "button" && item !== answer && item !== title && !(item.kind === "result" && item.working));
  const parts: ReactNode[] = [];
  const table = card.items.find((item) => item.kind === "table");
  // "A vs B" over columns headed A and B says it twice
  const said = title && table?.head && table.rows[0]!.length === 3 && title.text.split(/\s+(?:vs\.?|versus)\s+/i).join("|") === table.rows[0]!.slice(1).join("|");
  if (title && !said) parts.push(<div dir="auto" className="ck-title">{title.text}</div>);
  if (answer) parts.push(<Figure label={answer.label} value={live.shown(answer)} />);
  // the answer is written after its sliders: while they arrive its place is kept, so nothing below it moves
  else if (open && card.template === "calculator") parts.push(<Figure label={"\u00a0"} value={"\u00a0"} />);
  if (card.items.filter((item) => item.kind === "step").length > 1 && card.template === "checklist") parts.push(<StepsDone />);

  const alone = card.template === "progress" && shown.filter((item) => item.kind === "progress").length === 1;
  if (alone) shown.sort((a, b) => Number(b.kind === "progress") - Number(a.kind === "progress"));
  let step = 0;
  for (let index = 0; index < shown.length; index++) {
    const item = shown[index]!, group = TOGETHER[item.kind];
    const run = [item];
    while (group && index + 1 < shown.length && TOGETHER[shown[index + 1]!.kind] === group) run.push(shown[++index]!);
    parts.push(...draw(run, live, alone, step));
    if (item.kind === "step") step += run.length;
  }
  return parts;
}

type Pair = ItemOf<"fact"> | ItemOf<"result">;

function draw(run: CardItem[], live: LiveCard, alone: boolean, step: number): ReactNode[] {
  const [item] = run as [CardItem, ...CardItem[]];
  switch (item.kind) {
    case "title": case "section": return [<div dir="auto" className="ck-title">{item.text}</div>];
    case "text": return [<div dir="auto"><Words text={item.text} /></div>];
    case "step": return [<Steps items={run as ItemOf<"step">[]} from={step} />];
    case "event": return [<Plan items={run as ItemOf<"event">[]} />];
    case "day": return [<Days items={run as ItemOf<"day">[]} />];
    case "score": return [<Score item={item} />];
    case "chart": return [<Chart item={item} />];
    case "table": return [<Compare item={item} />];
    case "slider": return [<Slider slider={item} />];
    case "progress": return (run as ItemOf<"progress">[]).map((one) => alone
      ? <div><Figure label={one.label} value={one.value} /><Gauge ratio={one.ratio} tall /></div>
      : <div><Row label={one.label} value={one.value} className={sideBySide(one.label, one.value) ? "" : "ck-stacked"} /><Gauge ratio={one.ratio} /></div>);
    case "fact": case "result": {
      const pairs = (run as Pair[]).map((one) => ({ label: one.label, value: one.kind === "fact" ? one.value : live.shown(one), fact: one.kind === "fact" }));
      const figures = ["stat", "chart", "summary"].includes(live.card.template) && pairs.length <= 4 && pairs.every((pair) => isFigure(pair.value));
      if (figures) {
        const lead = live.card.template === "stat" && pairs.length === 1;
        return [<div className={lead ? "" : "ck-figures"}>{pairs.map((pair, index) => <Figure key={index} label={pair.label} value={pair.value} size={lead ? "lead" : "grid"} />)}</div>];
      }
      return [<div className="ck-list">{pairs.map((pair, index) => <Row key={index} label={pair.label} value={pair.fact ? <Words text={pair.value} /> : pair.value} className={sideBySide(pair.label, pair.value) ? "" : "ck-stacked"} />)}</div>];
    }
    default: return [];
  }
}
