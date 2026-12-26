import { sliderText, type CardItem, type CardSlider } from "../../../shared/chat-card";
import { CardButton, CardChart, CardSteps, CardTable, CardText, runs, share, sideBySide, sliderWords, type ItemOf, type LiveCard, type RenderText } from "./card-parts";
import type { LookProps } from "./ChatCard";
import { useSlide } from "./use-slide";

const HANDLE = 22;

/** The card is the reply's own bubble, set in rows; what you could say back waits on your side. */
export function BubbleLook({ live, render }: LookProps) {
  return (
    <>
      {live.body.length > 0 && <div className="cb-bubble">
        {runs(live.body, (item) => (item.kind === "step" ? "step" : null)).map((run, index) =>
          run[0]!.kind === "step" ? <CardSteps key={index} items={run as ItemOf<"step">[]} render={render} /> : <Row key={index} item={run[0]!} live={live} render={render} />)}
      </div>}
      {live.buttons.length > 0 && <div className="cb-keys">{live.buttons.map((text, index) => <CardButton key={index} text={text} />)}</div>}
    </>
  );
}

function Pair({ label, value, className }: { label: string; value: React.ReactNode; className?: string }) {
  return <div className={`cb-pair ${className ?? ""}`}><span dir="auto" className="cb-label">{label}</span><span dir="auto" className="cb-value">{value}</span></div>;
}

function Row({ item, live, render }: { item: CardItem; live: LiveCard; render: RenderText }) {
  switch (item.kind) {
    case "title": return <div dir="auto" className="cb-title">{item.text}</div>;
    case "section": return <div dir="auto" className="cb-section">{item.text}</div>;
    case "text": return <div dir="auto" className="cb-text"><CardText text={item.text} render={render} /></div>;
    case "fact": return <Pair label={item.label} value={<CardText text={item.value} render={render} />} className={sideBySide(item.label, item.value) ? "" : "cb-stacked"} />;
    case "progress": return (
      <div>
        <Pair label={item.label} value={item.value} />
        <div className="cb-meter" style={share(item.ratio)}><span /></div>
      </div>
    );
    case "chart": return <div>{item.label && <div dir="auto" className="cb-label">{item.label}</div>}<CardChart points={item.points} label={item.label} /></div>;
    case "table": return <CardTable item={item} render={render} />;
    case "slider": return <Slider slider={item} live={live} />;
    case "result": return item === live.answer
      ? <div className="cb-answer"><span dir="auto" className="cb-label">{item.label}</span><span className="cb-figure">{live.shown(item)}</span></div>
      : <Pair label={item.label} value={live.shown(item)} />;
    default: return null;
  }
}

function Slider({ slider, live }: { slider: CardSlider; live: LiveCard }) {
  const value = live.at(slider), words = sliderText(slider, value);
  const slide = useSlide(slider, value, (next) => live.move(slider, next), { inset: HANDLE });
  return (
    <div className="cb-slider">
      <Pair label={slider.label} value={words} />
      <div {...slide} aria-label={slider.label} aria-valuetext={sliderWords(live, words)} className="card-slide cb-slide">
        {live.curve && <Curve heights={live.curve} />}
        <span className="cb-rail"><span /></span>
        <span className="cb-handle" />
      </div>
    </div>
  );
}

function Curve({ heights }: { heights: readonly number[] }) {
  const path = heights.map((height, index) => `${index ? "L" : "M"}${((index / (heights.length - 1)) * 100).toFixed(2)} ${(100 - height * 100).toFixed(2)}`).join("");
  return (
    <svg aria-hidden="true" className="cb-curve" viewBox="0 0 100 100" preserveAspectRatio="none">
      <path d={path} vectorEffect="non-scaling-stroke" />
      <path d={path} vectorEffect="non-scaling-stroke" className="cb-curve-done" />
    </svg>
  );
}
