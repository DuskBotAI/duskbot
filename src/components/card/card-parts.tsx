import { createContext, useContext, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Check } from "@/icons";
import { cn } from "@/lib/cn";
import { haptic } from "@/mobile/haptics";
import { cardValues, formatQuantity, plainWords, sliderText, type Card, type CardItem, type CardResult, type CardSlider } from "../../../shared/chat-card";
import { CardHostContext } from "./card-host";
import { recallCard, rememberCard } from "./card-memory";
import { slideTransform, useSlide } from "./use-slide";

export type ItemOf<K extends CardItem["kind"]> = Extract<CardItem, { kind: K }>;
export type RenderText = (markdown: string) => ReactNode;

const SENT_MS = 1600;
/** Marks across the card's width: what every measured thing in it stands on. */
const MARKS = 41;
const MARK_WIDTH = 3;

export interface LiveCard {
  card: Card;
  rtl: boolean;
  render: RenderText;
  at: (slider: CardSlider) => number;
  move: (slider: CardSlider, value: number) => void;
  shown: (result: CardResult) => string;
  /** The result the card is about: its last one. */
  answer?: CardResult;
  /** The answer over the only slider's range, 0 to 1 both ways, when it bends. */
  curve?: number[];
  ticked: (step: number) => boolean;
  tick: (step: number) => void;
}

const LiveCardContext = createContext<LiveCard | null>(null);
export const LiveCardProvider = LiveCardContext.Provider;
export function useLive(): LiveCard {
  const live = useContext(LiveCardContext);
  if (!live) throw new Error("a card part outside its card");
  return live;
}

export function useLiveCard(card: Card, memoryKey: string, rtl: boolean, render: RenderText): LiveCard {
  const [memory, setMemory] = useState(() => recallCard(memoryKey));
  const { moved, ticked } = memory;
  const values = useMemo(() => cardValues(card, new Map(Object.entries(moved))), [card, moved]);
  const fixed = useMemo(() => {
    const answer = card.items.findLast((item): item is CardResult => item.kind === "result" && !item.working);
    const sliders = card.items.filter((item): item is CardSlider => item.kind === "slider");
    return { answer, curve: answer && sliders.length === 1 ? curveOf(card, sliders[0]!, answer) : undefined, steps: card.items.filter((item) => item.kind === "step") };
  }, [card]);
  return useMemo(() => {
    const keep = (next: typeof memory) => { rememberCard(memoryKey, next); setMemory(next); };
    const isTicked = (step: number) => ticked[step] ?? fixed.steps[step]?.done ?? false;
    return {
      card, rtl, render, answer: fixed.answer, curve: fixed.curve,
      at: (slider) => values.get(slider.key) ?? slider.start,
      move: (slider, value) => keep({ moved: { ...moved, [slider.key]: value }, ticked }),
      shown: (result) => formatQuantity(values.get(result.key) ?? NaN, result.prefix, result.formula.unit),
      ticked: isTicked,
      tick: (step) => {
        const done = !isTicked(step);
        const all = done && fixed.steps.every((_, index) => index === step || isTicked(index));
        haptic(all ? "success" : "toggle");
        keep({ moved, ticked: { ...ticked, [step]: done } });
      },
    };
  }, [card, memoryKey, rtl, render, fixed, values, moved, ticked]);
}

/** A straight line says nothing a number does not, so only a bend is drawn. */
function curveOf(card: Card, slider: CardSlider, answer: CardResult): number[] | undefined {
  const heights = Array.from({ length: MARKS }, (_, index) =>
    cardValues(card, new Map([[slider.key, slider.min + ((slider.max - slider.min) * index) / (MARKS - 1)]])).get(answer.key) ?? NaN);
  if (!heights.every(Number.isFinite)) return undefined;
  const low = Math.min(0, ...heights), high = Math.max(...heights), first = heights[0]!, last = heights.at(-1)!;
  const spread = high - Math.min(...heights);
  if (!(spread > 0)) return undefined;
  const bends = heights.some((height, index) => Math.abs(height - (first + ((last - first) * index) / (MARKS - 1))) > spread * 0.04);
  return bends ? heights.map((height) => Math.max(0, (height - low) / (high - low))) : undefined;
}

const MARKED = /[[\]*_`~<\\]|https?:/;
/** Words with Markdown in them go through the chat's own renderer; plain ones stay plain. */
export function Words({ text }: { text: string }) {
  const { render } = useLive();
  if (MARKED.test(text)) return <>{render(text)}</>;
  return text.includes("\n") ? <span className="whitespace-pre-line">{text}</span> : <>{text}</>;
}

/** The label sits beside its value while both fit on one line of a phone. */
export const sideBySide = (label: string, value: string): boolean => [...label].length + [...plainWords(value)].length <= 30;

export function Row({ label, value, className }: { label: string; value: ReactNode; className?: string }) {
  return <div className={cn("ck-row", className)}><span dir="auto" className="ck-soft">{label}</span><span dir="auto" className="ck-value">{value}</span></div>;
}

const WITH_UNIT = /^(.*\d[.,:/\d]*)(\s+[^\s\d][^\d]*)$/u;
/** A number set large, its unit smaller beside it. */
export function Figure({ label, value, size = "lead" }: { label: string; value: string; size?: "lead" | "grid" }) {
  const plain = plainWords(value), parts = WITH_UNIT.exec(plain);
  return <div className="ck-figure" data-size={size}><span dir="auto" className="ck-number">{parts ? <>{parts[1]}<span className="ck-unit">{parts[2]}</span></> : plain || value}</span><span dir="auto" className="ck-note">{label}</span></div>;
}

function MarkRow({ lit, count, heights }: { lit: boolean; count: number; heights?: readonly number[] }) {
  return (
    <span data-marks="" data-lit={lit || undefined} className="ck-marks">
      {Array.from({ length: count }, (_, index) => <i key={index} style={{ "--n": index, ...(heights ? { height: `max(6px, ${(heights[index]! * 100).toFixed(1)}%)` } : {}) } as CSSProperties} />)}
    </span>
  );
}

/** A faint row of marks, and the same row in the bot's colour uncovered up to the value. */
function Marks({ count = MARKS, heights, at, rtl }: { count?: number; heights?: readonly number[]; at?: number; rtl?: boolean }) {
  const still = (part: "reveal" | "held"): CSSProperties | undefined => (at === undefined ? undefined : { transform: slideTransform(part, at, MARK_WIDTH, rtl ? -1 : 1) });
  return (
    <>
      <MarkRow lit={false} count={count} heights={heights} />
      <span data-slide={at === undefined ? "reveal" : undefined} className="ck-reveal" style={still("reveal")}>
        <span data-slide={at === undefined ? "held" : undefined} className="ck-held" style={still("held")}><MarkRow lit count={count} heights={heights} /></span>
      </span>
    </>
  );
}

export function Gauge({ ratio, tall, wave }: { ratio: number; tall?: boolean; wave?: boolean }) {
  const { rtl } = useLive();
  // whole marks only: a cut one reads as a flaw
  return <div aria-hidden="true" className="ck-gauge" data-tall={tall || undefined} data-wave={wave || undefined}><Marks at={Math.round(ratio * (MARKS - 1)) / (MARKS - 1)} rtl={rtl} /></div>;
}

export function Slider({ slider }: { slider: CardSlider }) {
  const live = useLive();
  const value = live.at(slider), words = sliderText(slider, value);
  const slide = useSlide(slider, value, (next) => live.move(slider, next), { inset: MARK_WIDTH });
  return (
    <div>
      <Row label={slider.label} value={words} />
      <div {...slide} aria-label={slider.label} aria-valuetext={live.answer ? `${words}, ${live.answer.label} ${live.shown(live.answer)}` : words}
        className="ck-slide" data-curve={live.curve ? "" : undefined}>
        <span className="ck-scale"><Marks heights={live.curve} /></span>
        <span data-slide="handle" className="ck-rider"><span className="ck-needle" /></span>
      </div>
    </div>
  );
}

/** Steps the person can tick; the first index is the step's place among all the card's steps. */
export function Steps({ items, from }: { items: readonly ItemOf<"step">[]; from: number }) {
  const live = useLive();
  return (
    <div className="ck-steps">
      {items.map((item, index) => {
        const done = live.ticked(from + index);
        return (
          <div key={index} dir="auto" role="checkbox" aria-checked={done} tabIndex={0} className="ck-step"
            onClick={(event) => { if (!(event.target as Element).closest("a, button")) live.tick(from + index); }}
            onKeyDown={(event) => { if (event.target === event.currentTarget && (event.key === " " || event.key === "Enter")) { event.preventDefault(); live.tick(from + index); } }}>
            <span aria-hidden="true" className="ck-box"><span className="ck-box-on"><Check size={13} strokeWidth={2.75} /></span></span>
            <span className="ck-step-words"><Words text={item.text} /></span>
          </div>
        );
      })}
    </div>
  );
}

/** How far the steps are; when the last one is ticked, the marks stand up in a wave. */
export function StepsDone() {
  const live = useLive();
  const steps = live.card.items.filter((item) => item.kind === "step");
  const done = steps.filter((_, index) => live.ticked(index)).length;
  const whole = done === steps.length;
  const [wave, setWave] = useState(false);
  const before = useRef(whole);
  useEffect(() => {
    if (whole !== before.current) setWave(whole);
    before.current = whole;
  }, [whole]);
  return (
    <div className="ck-done">
      <div className="ck-done-gauge"><Gauge ratio={done / steps.length} wave={wave} /></div>
      <span className="ck-note tabular-nums">{done}/{steps.length}</span>
    </div>
  );
}

export function Plan({ items }: { items: readonly ItemOf<"event">[] }) {
  const counted = items.every((item) => /^\d+$/.test(item.when));
  return (
    <ol className="ck-plan" data-counted={counted || undefined}>
      {items.map((item, index) => (
        <li key={index}>
          <span aria-hidden="true" className="ck-stop">{counted ? item.when : ""}</span>
          <div dir="auto" className="ck-plan-words">
            {!counted && <div className="ck-when">{item.when}</div>}
            <Words text={item.text} />
          </div>
        </li>
      ))}
    </ol>
  );
}

/** A forecast: every day's range stands on one scale, so a warm day is further along. */
export function Days({ items }: { items: readonly ItemOf<"day">[] }) {
  const low = Math.min(...items.map((item) => item.low ?? item.high)), high = Math.max(...items.map((item) => item.high));
  const place = (value: number) => (high > low ? ((value - low) / (high - low)) * 100 : 50);
  const ranged = items.some((item) => item.low !== undefined);
  return (
    <div role="list" className="ck-days" data-ranged={ranged || undefined}>
      {items.map((item, index) => (
        <div role="listitem" key={index} className="ck-day">
          <span dir="auto">{item.label}</span>
          <span dir="auto" className="ck-day-words">{item.text}</span>
          {ranged && <span className="ck-soft ck-day-low">{item.low ?? ""}{item.low !== undefined && "°"}</span>}
          <span aria-hidden="true" className="ck-range"><span style={item.low === undefined || item.low === item.high
            ? { insetInlineStart: `calc(${place(item.high)}% - ${place(item.high) * 0.06}px)`, width: 6 }
            : { insetInlineStart: `${place(item.low)}%`, insetInlineEnd: `${100 - place(item.high)}%` }} /></span>
          <span className="ck-day-high">{item.high}{item.unit}</span>
        </div>
      ))}
    </div>
  );
}

export function Score({ item }: { item: ItemOf<"score"> }) {
  const best = Math.max(item.sides[0].score, item.sides[1].score);
  return (
    <div>
      {item.label && <div dir="auto" className="ck-note">{item.label}</div>}
      {item.sides.map((side, index) => (
        <div key={index} className="ck-side" data-behind={side.score < best || undefined}>
          <span dir="auto">{side.name}</span><span className="ck-side-score">{side.score}</span>
        </div>
      ))}
    </div>
  );
}

export function Chart({ item }: { item: ItemOf<"chart"> }) {
  const { points, label } = item;
  const low = Math.min(0, ...points.map((point) => point.value)), high = Math.max(0, ...points.map((point) => point.value));
  const top = Math.max(...points.map((point) => point.value));
  const share = (value: number) => (high > low ? ((value - low) / (high - low)) * 100 : 0);
  const every = Math.ceil(points.length / 7);
  const figures = points.length <= 7 && points.every((point) => [...point.text].length <= 7);
  const words = points.map((point) => `${point.label} ${point.text}`.trim()).join(", ");
  return (
    <div>
      {label && <div dir="auto" className="ck-soft">{label}</div>}
      <div role="img" aria-label={label ? `${label}: ${words}` : words} className="ck-chart" dir="ltr" data-dense={points.length > 12 || undefined}>
        {points.map((point, index) => (
          <div key={index} className="ck-point" title={`${point.label} ${point.text}`.trim()} data-top={point.value === top || undefined}>
            <div className="ck-plot">
              <span className="ck-bar" style={{ "--n": index, bottom: `${Math.min(share(0), share(point.value))}%`, height: `max(3px, ${Math.abs(share(point.value) - share(0))}%)` } as CSSProperties} />
              {(figures || point.value === top) && <span className="ck-bar-figure" style={{ bottom: `calc(${Math.max(share(0), share(point.value))}% + 4px)` }}>{point.text}</span>}
            </div>
            {point.label && <span className="ck-bar-label">{index % every === 0 ? point.label : "\u00a0"}</span>}
          </div>
        ))}
      </div>
    </div>
  );
}

/** Two things side by side get half the card each, with what is compared above them; more columns are a plain grid. */
export function Compare({ item }: { item: ItemOf<"table"> }) {
  const width = item.rows[0]!.length;
  const [head, ...rest] = item.rows;
  const rows = item.head ? rest : item.rows;
  if (width === 2) {
    return (
      <div className="ck-list">
        {item.head && <Row label={plainWords(head![0]!)} value={plainWords(head![1]!)} className="ck-head" />}
        {rows.map((row, index) => <Row key={index} label={plainWords(row[0]!)} value={<Words text={row[1]!} />} className={sideBySide(row[0]!, row[1]!) ? "" : "ck-stacked"} />)}
      </div>
    );
  }
  if (width === 3) {
    return (
      <div className="ck-compare">
        {item.head && <div className="ck-versus ck-head">{head!.slice(1).map((cell, index) => <span key={index} dir="auto">{plainWords(cell)}</span>)}</div>}
        {rows.map((row, index) => (
          <div key={index}>
            <div dir="auto" className="ck-note">{plainWords(row[0]!)}</div>
            <div className="ck-versus">{row.slice(1).map((cell, at) => <span key={at} dir="auto"><Words text={cell} /></span>)}</div>
          </div>
        ))}
      </div>
    );
  }
  return (
    <table className="ck-table">
      {item.head && <thead><tr>{head!.map((cell, index) => <th key={index} scope="col" dir="auto">{plainWords(cell)}</th>)}</tr></thead>}
      <tbody>{rows.map((row, index) => <tr key={index}>{row.map((cell, at) => <td key={at} dir="auto"><Words text={cell} /></td>)}</tr>)}</tbody>
    </table>
  );
}

/** A tap says these words as the person's next message, then the button rests a moment so one press is one message. */
export function Key({ text }: { text: string }) {
  const { send } = useContext(CardHostContext);
  const [sent, setSent] = useState(false);
  const resting = useRef(false);
  const timer = useRef<number>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  if (!send) return <span dir="auto" className="ck-key" data-still="">{text}</span>;
  return (
    <button type="button" dir="auto" data-sent={sent || undefined} aria-disabled={sent || undefined} className="ck-key"
      onClick={() => {
        // set at once, not on the next render: two presses in one tick are one message
        if (resting.current) return;
        resting.current = true;
        haptic("tap");
        setSent(true);
        send(text);
        timer.current = window.setTimeout(() => { resting.current = false; setSent(false); }, SENT_MS);
      }}>
      {text}
    </button>
  );
}
