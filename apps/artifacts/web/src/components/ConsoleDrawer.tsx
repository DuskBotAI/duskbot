import { useState } from "react";
import { ChevronUp, Copy, Wrench, X } from "lucide-react";

import { copyText } from "../lib/copy";
import { toast } from "../lib/toast";
import { IconButton, cn } from "./ui";

export interface FrameError { message: string; line?: number; at: number }

export function errorsForBot(title: string, version: number, errors: FrameError[]): string {
  return [`"${title}" v${version} shows these errors in its preview:`, ...errors.map((e) => `- ${e.message}${e.line ? ` (line ${e.line})` : ""}`)].join("\n");
}

export async function copyErrorsForBot(title: string, version: number, errors: FrameError[]) {
  toast((await copyText(errorsForBot(title, version, errors))) ? "Copied. Paste it to your bot" : "Couldn't copy");
}

export function ConsoleDrawer({ errors, title, version, onClear, onFix }: { errors: FrameError[]; title: string; version: number; onClear: () => void; onFix?: () => void }) {
  const [open, setOpen] = useState(false);
  if (!errors.length) return null;
  return (
    <div data-console className="no-print absolute inset-x-0 bottom-0 z-20 bg-panel shadow-[0_-1px_0_var(--color-edge)] animate-row-in">
      <div className="flex h-9 items-center gap-2 px-3">
        <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="flex h-full min-w-0 flex-1 items-center gap-2 text-start text-[13px] text-ink-secondary transition-colors duration-(--dur-quick) hover:text-ink">
          <span className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-danger px-1.5 text-[11px] font-medium tabular-nums text-white">{errors.length}</span>
          <span className="min-w-0 truncate">{errors.length === 1 ? "1 error in the preview" : `${errors.length} errors in the preview`}</span>
          <ChevronUp size={14} aria-hidden="true" className={cn("shrink-0 transition-transform duration-(--dur-fast) ease-(--ease-out-soft)", open ? "rotate-0" : "rotate-180")} />
        </button>
        {onFix ? (
          <button
            type="button"
            onClick={onFix}
            className="inline-flex h-7 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-[12.5px] font-medium text-ink transition-[background-color,transform] duration-(--dur-quick) hover:bg-ink/[0.06] active:scale-[0.96]"
          >
            <Wrench size={13} aria-hidden="true" />Ask to fix it
          </button>
        ) : (
          <button
            type="button"
            aria-label="Copy the errors for your bot"
            onClick={() => void copyErrorsForBot(title, version, errors)}
            className="inline-flex h-7 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-[12.5px] font-medium text-ink transition-colors duration-(--dur-quick) hover:bg-ink/[0.06]"
          >
            <Copy size={13} aria-hidden="true" /><span>Copy<span className="max-[479px]:hidden"> for your bot</span></span>
          </button>
        )}
        <IconButton label="Clear errors" onClick={onClear}><X size={14} aria-hidden="true" /></IconButton>
      </div>
      <div inert={!open} className={cn("grid transition-[grid-template-rows] duration-(--dur-fast) ease-(--ease-out-soft) motion-reduce:transition-none", open ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}>
        <ol className="max-h-48 min-h-0 overflow-y-auto px-3 font-mono text-[12px] leading-5 [&>li:last-child]:mb-3">
          {errors.map((e, i) => (
            <li key={i} className="flex gap-3 py-1 text-danger shadow-[0_-1px_0_var(--color-edge)] first:shadow-none">
              <span className="min-w-0 flex-1 break-words">{e.message}</span>
              {e.line && <span className="shrink-0 text-ink-tertiary">line {e.line}</span>}
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
