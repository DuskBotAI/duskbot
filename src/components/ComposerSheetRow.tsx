import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import type { ChevronDown } from "../icons";

export function SheetAction({ icon: Icon, label, onClick, ...marks }: {
  icon: typeof ChevronDown; label: string; onClick: () => void; "data-failed-edit"?: string; "data-usage-see"?: string;
}) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} {...marks}
      className="inline-flex size-7 shrink-0 items-center justify-center rounded-full text-ink-secondary hover:bg-ink/10 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus pointer-coarse:size-9">
      <Icon size={15} strokeWidth={1.75} aria-hidden="true" />
    </button>
  );
}

/** What a message box notice says and does: one 40px line on a sheet, or two lines on a phone. */
export function SheetRow({ icon, text, detail, sheet = false, wraps = false, asleep = false, children }: {
  icon: ReactNode;
  text: string;
  detail?: string | null;
  sheet?: boolean;
  wraps?: boolean;
  /** Under another sheet, where its buttons cannot be reached. */
  asleep?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={cn("flex items-center gap-2 text-[13px] leading-5 text-ink", sheet ? "h-10 px-[9px]" : "py-1.5")}>
      <span aria-hidden="true" className="flex size-7 shrink-0 items-center justify-center">{icon}</span>
      <div className={cn("min-w-0 flex-1", sheet ? "flex gap-2" : "py-1")}>
        <span dir="auto" data-tip-clipped={text} className={cn("block min-w-0", !wraps && "truncate")}>{text}</span>
        {detail && <span dir="auto" data-tip-clipped={detail} className={cn("block text-ink-secondary", sheet ? "max-w-[60%] shrink-0 truncate" : "text-[12px] leading-4")}>{detail}</span>}
      </div>
      <div inert={asleep} className="flex shrink-0 items-center gap-0.5 pointer-coarse:gap-2">{children}</div>
    </div>
  );
}
