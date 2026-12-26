import { useContext, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Check } from "@/icons";
import { cn } from "@/lib/cn";
import { cardValues, formatQuantity, plainWords, type Card, type CardItem, type CardPoint, type CardResult, type CardSlider } from "../../../shared/chat-card";
import { CardHostContext } from "./card-host";

export type ItemOf<K extends CardItem["kind"]> = Extract<CardItem, { kind: K }>;
export type RenderText = (markdown: string) => ReactNode;

const SENT_MS = 1600;
const CURVE_POINTS = 41;

export interface LiveCard {
  card: Card;
  /** The card without its reckoning steps and buttons, in the order written. */
  body: CardItem[];
  buttons: string[];
  at: (slider: CardSlider) => number;
  move: (slider: CardSlider, value: number) => void;
  shown: (result: CardResult) => string;
  /** The result the card is about: its last one. */
  answer?: CardResult;
  /** The answer over the only slider's range, 0 to 1 both ways, when it bends. */
  curve?: number[];
}

export function useLiveCard(card: Card): LiveCard {
  const [moved, setMoved] = useState<ReadonlyMap<string, number>>(() => new Map());
  const values = useMemo(() => cardValues(card, moved), [card, moved]);
  return useMemo(() => {
    const body = card.items.filter((item) => item.kind !== "button" && !(item.kind === "result" && item.working));
    const answer = body.findLast((item): item is CardResult => item.kind === "result");
    const sliders = body.filter((item): item is CardSlider => item.kind === "slider");
    return {
      card, body, answer,
      buttons: card.items.flatMap((item) => (item.kind === "button" ? [item.text] : [])),
      at: (slider) => values.get(slider.key) ?? slider.start,
      move: (slider, value) => setMoved((before) => new Map(before).set(slider.key, value)),
      shown: (result) => formatQuantity(values.get(result.key) ?? NaN, result.prefix, result.formula.unit),
      curve: answer && sliders.length === 1 ? curveOf(card, sliders[0]!, answer) : undefined,
    };
  }, [card, values]);
}

/** A straight line says nothing a number does not, so only a bend is drawn. */
function curveOf(card: Card, slider: CardSlider, answer: CardResult): number[] | undefined {
  const heights = Array.from({ length: CURVE_POINTS }, (_, index) =>
    cardValues(card, new Map([[slider.key, slider.min + ((slider.max - slider.min) * index) / (CURVE_POINTS - 1)]])).get(answer.key) ?? NaN);
  if (!heights.every(Number.isFinite)) return undefined;
  const low = Math.min(0, ...heights), high = Math.max(...heights), first = heights[0]!, last = heights.at(-1)!;
  const spread = high - Math.min(...heights);
  if (!(spread > 0)) return undefined;
  const bends = heights.some((height, index) => Math.abs(height - (first + ((last - first) * index) / (CURVE_POINTS - 1))) > spread * 0.04);
  return bends ? heights.map((height) => Math.max(0, (height - low) / (high - low))) : undefined;
}

const MARKED = /[[\]*_`~<\\]|https?:/;
/** Words with Markdown in them go through the chat's own renderer; plain ones stay plain. */
export function CardText({ text, render }: { text: string; render: RenderText }) {
  if (!MARKED.test(text) && !text.includes("\n")) return <>{text}</>;
  return MARKED.test(text) || /^\s*(?:[-*+]|\d+[.)])\s/m.test(text) ? <>{render(text)}</> : <span className="whitespace-pre-line">{text}</span>;
}

/** The label sits beside its value while both fit on one line. */
export const sideBySide = (label: string, value: string): boolean => [...label].length + [...plainWords(value)].length <= 30;

/** How a slider reads aloud: its own value, then what it gives. */
export function sliderWords(live: LiveCard, value: string): string {
  return live.answer ? `${value}, ${live.answer.label} ${live.shown(live.answer)}` : value;
}

export function StepMark({ done }: { done: boolean }) {
  return <span aria-hidden="true" data-done={done || undefined} className="card-step-mark">{done && <Check size={12} strokeWidth={2.5} />}</span>;
}

export function CardSteps({ items, render }: { items: readonly ItemOf<"step">[]; render: RenderText }) {
  return (
    <ul className="card-steps">
      {items.map((item, index) => (
        <li key={index} dir="auto" data-done={item.done || undefined}>
          <StepMark done={item.done} />
          <span className="min-w-0"><CardText text={item.text} render={render} /><span className="sr-only">{item.done ? " ✓" : ""}</span></span>
        </li>
      ))}
    </ul>
  );
}

export function CardChart({ points, label }: { points: readonly CardPoint[]; label: string }) {
  const low = Math.min(0, ...points.map((point) => point.value)), high = Math.max(0, ...points.map((point) => point.value));
  const top = Math.max(...points.map((point) => point.value));
  const share = (value: number) => (high > low ? ((value - low) / (high - low)) * 100 : 0);
  const every = Math.ceil(points.length / 7);
  const figures = points.length <= 7 && points.every((point) => [...point.text].length <= 7);
  const words = points.map((point) => `${point.label} ${point.text}`.trim()).join(", ");
  return (
    <div role="img" aria-label={label ? `${label}: ${words}` : words} className="card-chart" dir="ltr" data-dense={points.length > 12 || undefined}>
      {points.map((point, index) => (
        <div key={index} className="card-chart-point" title={`${point.label} ${point.text}`.trim()}>
          <div className="card-chart-plot">
            <span className="card-chart-bar" data-top={point.value === top || undefined}
              style={{ bottom: `${Math.min(share(0), share(point.value))}%`, height: `max(3px, ${Math.abs(share(point.value) - share(0))}%)` }}>
              {(figures || point.value === top) && <span className="card-chart-figure">{point.text}</span>}
            </span>
          </div>
          {point.label && <span className="card-chart-label">{index % every === 0 ? point.label : " "}</span>}
        </div>
      ))}
    </div>
  );
}

export function CardTable({ item, render }: { item: ItemOf<"table">; render: RenderText }) {
  const [head, ...rest] = item.rows;
  const rows = item.head ? rest : item.rows;
  return (
    <table className="card-table">
      {item.head && <thead><tr>{head!.map((cell, index) => <th key={index} scope="col" dir="auto">{plainWords(cell)}</th>)}</tr></thead>}
      <tbody>{rows.map((row, index) => <tr key={index}>{row.map((cell, at) => <td key={at} dir="auto"><CardText text={cell} render={render} /></td>)}</tr>)}</tbody>
    </table>
  );
}

/** A tap says these words as the person's next message, then the button rests a moment so one press is one message. */
export function CardButton({ text, className, children }: { text: string; className?: string; children?: ReactNode }) {
  const { send } = useContext(CardHostContext);
  const [sent, setSent] = useState(false);
  const resting = useRef(false);
  const timer = useRef<number>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  if (!send) return <span dir="auto" className={cn("card-key", className)} data-still="">{text}</span>;
  return (
    <button type="button" dir="auto" data-sent={sent || undefined} aria-disabled={sent || undefined} className={cn("card-key", className)}
      onClick={() => {
        // set at once, not on the next render: two presses in one tick are one message
        if (resting.current) return;
        resting.current = true;
        setSent(true);
        send(text);
        timer.current = window.setTimeout(() => { resting.current = false; setSent(false); }, SENT_MS);
      }}>
      <span className="min-w-0 [overflow-wrap:anywhere]">{text}</span>
      {children}
    </button>
  );
}

export const share = (ratio: number): CSSProperties => ({ "--at": ratio.toFixed(4) }) as CSSProperties;

/** Runs of one kind drawn together: steps as one list, facts as one block. */
export function runs(body: readonly CardItem[], together: (item: CardItem) => string | null): CardItem[][] {
  const out: CardItem[][] = [];
  for (const item of body) {
    const last = out.at(-1);
    const kind = together(item);
    if (last && kind && together(last[0]!) === kind) last.push(item);
    else out.push([item]);
  }
  return out;
}
