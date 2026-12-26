import { plainWords, sliderText, type CardItem, type CardSlider } from "../../../shared/chat-card";
import { CardButton, CardChart, CardSteps, CardTable, CardText, runs, share, sliderWords, type ItemOf, type LiveCard, type RenderText } from "./card-parts";
import type { LookProps } from "./ChatCard";
import { useSlide } from "./use-slide";

const small = (item: CardItem, live: LiveCard): boolean =>
  (item.kind === "fact" && [...plainWords(item.value)].length <= 14 && [...item.label].length <= 20) || (item.kind === "progress" && [...item.value].length <= 14) || (item.kind === "result" && item !== live.answer);

/** One small tile a fact, packed as close as bubbles in a group. A tile that measures something is its own gauge. */
export function TilesLook({ live, render }: LookProps) {
  const groups = runs(live.body, (item) => (item.kind === "step" ? "step" : small(item, live) ? "small" : null));
  return (
    <div className="ct-tiles">
      {groups.map((run, index) => {
        if (run[0]!.kind === "step") return <div key={index} className="ct-tile ct-wide"><CardSteps items={run as ItemOf<"step">[]} render={render} /></div>;
        return run.map((item, at) => <Tile key={`${index}.${at}`} item={item} live={live} render={render} wide={!small(item, live) || (run.length % 2 === 1 && at === run.length - 1)} />);
      })}
      {live.buttons.length > 0 && <div className="ct-keys ct-wide">{live.buttons.map((text, index) => <CardButton key={index} text={text} />)}</div>}
    </div>
  );
}

function Tile({ item, live, render, wide }: { item: CardItem; live: LiveCard; render: RenderText; wide: boolean }) {
  const span = wide ? "ct-wide" : "";
  switch (item.kind) {
    case "title": return <div dir="auto" className="ct-title ct-wide">{item.text}</div>;
    case "section": return <div dir="auto" className="ct-section ct-wide">{item.text}</div>;
    case "text": return <div dir="auto" className="ct-tile ct-wide"><CardText text={item.text} render={render} /></div>;
    case "fact": {
      const long = [...plainWords(item.value)].length > 14;
      return <div className={`ct-tile ${span}`}><span dir="auto" className="ct-label">{item.label}</span><span dir="auto" className={long ? "ct-words" : "ct-value"}><CardText text={item.value} render={render} /></span></div>;
    }
    case "progress": return <div className={`ct-tile ct-gauge ${span}`} style={share(item.ratio)}><span dir="auto" className="ct-label">{item.label}</span><span dir="auto" className="ct-value">{item.value}</span></div>;
    case "chart": return <div className="ct-tile ct-wide">{item.label && <span dir="auto" className="ct-label">{item.label}</span>}<CardChart points={item.points} label={item.label} /></div>;
    case "table": return <div className="ct-tile ct-wide"><CardTable item={item} render={render} /></div>;
    case "slider": return <Slider slider={item} live={live} />;
    case "result": return <div className={`ct-tile ${item === live.answer ? "ct-answer ct-wide" : span}`}><span dir="auto" className="ct-label">{item.label}</span><span className="ct-value">{live.shown(item)}</span></div>;
    default: return null;
  }
}

/** The whole tile is the slider. */
function Slider({ slider, live }: { slider: CardSlider; live: LiveCard }) {
  const value = live.at(slider), words = sliderText(slider, value);
  const slide = useSlide(slider, value, (next) => live.move(slider, next));
  return (
    <div {...slide} aria-label={slider.label} aria-valuetext={sliderWords(live, words)} className="card-slide ct-tile ct-gauge ct-slide ct-wide">
      <span dir="auto" className="ct-slide-label">{slider.label}</span>
      <span className="ct-value">{words}</span>
      <span className="ct-grip" />
    </div>
  );
}
