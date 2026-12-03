// The variant picker for a lab page: number keys or arrows switch, R replays, ?v=<n> keeps the pick across reloads,
// ?bare=1 hides it for screenshots.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import "./proto-picker.css";

export interface ProtoVariant {
  name: string;
  render: () => ReactNode;
}

const query = new URLSearchParams(location.search);

export function ProtoPicker({ variants, position = "bottom" }: { variants: ProtoVariant[]; position?: "bottom" | "top" }) {
  const requested = Number.parseInt(query.get("v") ?? "", 10);
  const [current, setCurrent] = useState(requested >= 1 && requested <= variants.length ? requested - 1 : 0);
  const [mountKey, setMountKey] = useState(0);
  const [ready, setReady] = useState(false);
  const nav = useRef<HTMLElement>(null);
  const items = useRef<Array<HTMLButtonElement | null>>([]);
  const highlight = useRef<HTMLSpanElement>(null);

  const select = useCallback((index: number) => {
    if (index < 0 || index >= variants.length) return;
    setCurrent(index);
    setMountKey((key) => key + 1);
    const url = new URL(location.href);
    url.searchParams.set("v", String(index + 1));
    history.replaceState(null, "", url);
  }, [variants.length]);

  const place = useCallback(() => {
    const item = items.current[current];
    if (!item || !highlight.current) return;
    highlight.current.style.width = `${item.offsetWidth}px`;
    highlight.current.style.transform = `translateX(${item.offsetLeft}px)`;
  }, [current]);

  useLayoutEffect(place, [place]);
  useEffect(() => {
    const frame = requestAnimationFrame(() => requestAnimationFrame(() => setReady(true)));
    addEventListener("resize", place);
    return () => { cancelAnimationFrame(frame); removeEventListener("resize", place); };
  }, [place]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName) || target.isContentEditable)) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const number = Number.parseInt(event.key, 10);
      if (number >= 1 && number <= variants.length) select(number - 1);
      else if (event.key === "ArrowRight") select((current + 1) % variants.length);
      else if (event.key === "ArrowLeft") select((current - 1 + variants.length) % variants.length);
      else if (event.key === "r" || event.key === "R") setMountKey((key) => key + 1);
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [current, select, variants.length]);

  return (
    <>
      <div key={`${current}-${mountKey}`} style={{ display: "contents" }}>{variants[current]!.render()}</div>
      {query.get("bare") !== "1" && (
        <nav ref={nav} className="proto-picker" aria-label="Prototype variants" data-ready={ready ? "" : undefined} data-position={position === "top" ? "top" : undefined}>
          <span ref={highlight} className="proto-picker-highlight" aria-hidden="true" />
          {variants.map((variant, index) => (
            <button
              key={variant.name}
              ref={(element) => { items.current[index] = element; }}
              type="button"
              className="proto-picker-item"
              data-active={index === current ? "" : undefined}
              aria-current={index === current ? "true" : undefined}
              onClick={() => select(index)}
            >{variant.name}</button>
          ))}
          <span className="proto-picker-divider" aria-hidden="true" />
          <button type="button" className="proto-picker-item proto-picker-replay" aria-label="Replay animation (R)" onClick={() => setMountKey((key) => key + 1)}>↻</button>
        </nav>
      )}
    </>
  );
}
