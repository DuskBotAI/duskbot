import { Icon } from "./Icon";

export type SlotGlyph = "waveform" | "mic" | "arrow-up" | "stop";

export function SlotGlyphGhost({ glyph, ink }: { glyph: SlotGlyph; ink: string }) {
  return (
    <span aria-hidden="true" data-composer-glyph-ghost className="pointer-events-none absolute bottom-0 right-0 z-[1] flex size-7 items-center justify-center" style={{ color: ink }}>
      {glyph === "stop" ? <span aria-hidden className="composer-glyph-out block size-[10px] rounded-[2.5px] bg-current" /> : <Icon name={glyph} variant="filled" size={16} className="composer-glyph-out" />}
    </span>
  );
}
