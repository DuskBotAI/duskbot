import { AppWindow, Atom } from "lucide-react";

import type { ArtifactFormat, ArtifactKind } from "../lib/contract";
import { cn } from "./ui";

/** An artifact drawn as the top sheet of its stack: one edge peeks out behind it for each earlier version, up to two. */
export function SheetThumb({ kind, format, lines, head, className }: { kind: ArtifactKind; format: ArtifactFormat; lines?: string[]; head: number; className?: string }) {
  const edges = Math.min(2, Math.max(0, head - 1));
  return (
    <div aria-hidden="true" className={cn("relative aspect-[16/10] overflow-hidden rounded-[14px] bg-thumb transition-colors duration-(--dur-quick)", className)}>
      {edges >= 2 && <span className="sheet-edge sheet-edge-2 absolute inset-x-[20%] top-[calc(16%-14px)] h-8 rounded-[7px] bg-[color-mix(in_srgb,var(--color-thumb-sheet)_45%,var(--color-thumb))] shadow-[0_1px_1px_rgb(0_0_0/0.04)]" />}
      {edges >= 1 && <span className="sheet-edge sheet-edge-1 absolute inset-x-[16%] top-[calc(16%-7px)] h-8 rounded-[8px] bg-[color-mix(in_srgb,var(--color-thumb-sheet)_75%,var(--color-thumb))] shadow-[0_1px_1px_rgb(0_0_0/0.04)]" />}
      <div className="sheet-top absolute inset-x-[12%] bottom-[-10%] top-[16%] overflow-hidden rounded-[9px] bg-thumb-sheet shadow-[0_1px_2px_rgb(0_0_0/0.05)]">
        {kind === "doc" ? (
          <div className="px-[9%] pt-[8%] [mask-image:linear-gradient(to_bottom,black_55%,transparent_92%)]">
            {(lines?.length ? lines : [""]).slice(0, 6).map((line, i) => (
              <p key={i} dir="auto" className={cn("truncate", i === 0 ? "mb-1 text-[12px] font-medium leading-4 text-ink" : "text-[10.5px] leading-[15px] text-ink-secondary")}>{line}</p>
            ))}
          </div>
        ) : (
          <div className="flex h-full flex-col">
            <div className="flex h-[22%] max-h-6 items-center justify-between px-[7%] font-mono text-[9.5px] text-ink-tertiary shadow-[0_1px_0_var(--color-edge)]"><span>{format === "jsx" ? "App.tsx" : "index.html"}</span><span className="tabular-nums">v{head}</span></div>
            <div className="flex flex-1 items-center justify-center pb-[12%] text-ink-tertiary">
              {format === "jsx" ? <Atom size={26} strokeWidth={1.5} /> : <AppWindow size={26} strokeWidth={1.5} />}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
