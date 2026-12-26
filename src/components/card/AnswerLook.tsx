import { ArrowUp } from "@/icons";
import { plainWords, sliderText, type CardItem, type CardSlider } from "../../../shared/chat-card";
import { CardButton, CardChart, CardSteps, CardTable, CardText, runs, share, sideBySide, sliderWords, type ItemOf, type LiveCard, type RenderText } from "./card-parts";
import type { LookProps } from "./ChatCard";
import { useSlide } from "./use-slide";

const TICKS = 41;

/** The figure the card opens on: its live answer, or the first thing it says when that is short. */
function heroOf(live: LiveCard): CardItem | undefined {
  if (live.answer) return live.answer;
  const first = live.body.find((item) => item.kind !== "title");
  return (first?.kind === "fact" || first?.kind === "progress") && [...plainWords(first.value)].length <= 9 ? first : undefined;
}

/** One figure said large on the bare chat, then the rest small beneath it. Everything measured stands on one row of ticks. */
export function AnswerLook({ live, render }: LookProps) {
  const hero = heroOf(live);
  const title = live.body.find((item) => item.kind === "title");
  const rest = live.body.filter((item) => item !== hero && item !== title);
  const short = (item: CardItem) => (item.kind === "fact" && [...plainWords(item.value)].length <= 16) || (item.kind === "result");
  return (
    <div className="ans-card">
      {title?.kind === "title" && <div dir="auto" className="ans-title">{title.text}</div>}
      {hero && (
        <div className="ans-hero">
          <span dir="auto" className="ans-figure">{hero.kind === "result" ? live.shown(hero) : hero.kind === "fact" || hero.kind === "progress" ? hero.value : ""}</span>
          <span dir="auto" className="ans-label">{"label" in hero ? hero.label : ""}</span>
          {hero.kind === "progress" && <Ticks ratio={hero.ratio} />}
        </div>
      )}
      {runs(rest, (item) => (item.kind === "step" ? "step" : short(item) ? "short" : null)).map((run, index) => {
        if (run[0]!.kind === "step") return <CardSteps key={index} items={run as ItemOf<"step">[]} render={render} />;
        if (short(run[0]!)) return <dl key={index} className="ans-facts">{run.map((item, at) => <Fact key={at} item={item} live={live} render={render} />)}</dl>;
        return <Block key={index} item={run[0]!} live={live} render={render} />;
      })}
      {live.buttons.length > 0 && <div className="ans-keys">{live.buttons.map((text, index) => <CardButton key={index} text={text}><ArrowUp aria-hidden="true" size={14} strokeWidth={2.25} /></CardButton>)}</div>}
    </div>
  );
}

function Fact({ item, live, render }: { item: CardItem; live: LiveCard; render: RenderText }) {
  if (item.kind !== "fact" && item.kind !== "result") return null;
  return <div><dt dir="auto" className="ans-label">{item.label}</dt><dd dir="auto">{item.kind === "fact" ? <CardText text={item.value} render={render} /> : live.shown(item)}</dd></div>;
}

function Block({ item, live, render }: { item: CardItem; live: LiveCard; render: RenderText }) {
  switch (item.kind) {
    case "section": return <div dir="auto" className="ans-section">{item.text}</div>;
    case "text": return <div dir="auto"><CardText text={item.text} render={render} /></div>;
    case "fact": return <div className={sideBySide(item.label, item.value) ? "ans-line" : "ans-stack"}><span dir="auto" className="ans-label">{item.label}</span><span dir="auto"><CardText text={item.value} render={render} /></span></div>;
    case "progress": return <div><div className="ans-line"><span dir="auto" className="ans-label">{item.label}</span><span dir="auto">{item.value}</span></div><Ticks ratio={item.ratio} /></div>;
    case "chart": return <div>{item.label && <div dir="auto" className="ans-label">{item.label}</div>}<CardChart points={item.points} label={item.label} /></div>;
    case "table": return <CardTable item={item} render={render} />;
    case "slider": return <Slider slider={item} live={live} />;
    default: return null;
  }
}

function Ticks({ ratio }: { ratio: number }) {
  // whole ticks only: a cut one reads as a flaw
  return <div aria-hidden="true" className="ans-ticks" style={share(Math.round(ratio * (TICKS - 1)) / (TICKS - 1))}><TickRow /></div>;
}

/** The faint row, and the same row in the bot's colour cut at the value. */
function TickRow({ heights }: { heights?: readonly number[] }) {
  const row = (className: string) => (
    <span className={className}>
      {Array.from({ length: TICKS }, (_, index) => <i key={index} style={heights ? { height: `max(6px, ${(heights[index]! * 100).toFixed(1)}%)` } : undefined} />)}
    </span>
  );
  return <>{row("ans-row")}{row("ans-row ans-row-done")}</>;
}

function Slider({ slider, live }: { slider: CardSlider; live: LiveCard }) {
  const value = live.at(slider), words = sliderText(slider, value);
  const slide = useSlide(slider, value, (next) => live.move(slider, next));
  return (
    <div>
      <div className="ans-line"><span dir="auto" className="ans-label">{slider.label}</span><span>{words}</span></div>
      <div {...slide} aria-label={slider.label} aria-valuetext={sliderWords(live, words)} className="card-slide ans-ticks ans-slide" data-curve={live.curve ? "" : undefined}>
        <TickRow heights={live.curve} />
        <span className="ans-needle" />
      </div>
    </div>
  );
}
