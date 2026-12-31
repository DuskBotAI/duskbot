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

export function SheetRow({ icon, text, detail, phone = false, asleep = false, children }: {
  icon: ReactNode;
  text: string;
  detail?: string | null;
  phone?: boolean;
  /** Under another sheet, where its buttons cannot be reached. */
  asleep?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={cn("flex items-center text-[13px] text-ink", phone ? "h-[60px] gap-1 px-1.5 leading-4" : "h-10 gap-2 px-[9px] leading-5")}>
      <span aria-hidden="true" className="flex size-7 shrink-0 items-center justify-center">{icon}</span>
      <div className={cn("min-w-0 flex-1", phone ? "line-clamp-3 break-words" : "flex gap-2")}>
        <span dir="auto" data-tip-clipped={text} className={cn("block min-w-0", phone ? "text-balance" : "truncate")}>{text}</span>
        {detail && <span dir="auto" data-tip-clipped={detail} className={cn("block text-ink-secondary", phone ? "text-[12px]" : "max-w-[60%] shrink-0 truncate")}>{detail}</span>}
      </div>
      <div inert={asleep} className={cn("flex shrink-0 items-center", phone ? "[&>button]:size-11" : "gap-0.5 pointer-coarse:gap-2")}>{children}</div>
    </div>
  );
}
