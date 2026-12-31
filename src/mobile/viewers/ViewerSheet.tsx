import { cn } from "@/lib/cn";
import { androidApp } from "@/lib/store-app";
import { AndroidPageBar } from "../AndroidPageBar";
import { Sheet, type SheetProps } from "../Sheet";
import { SheetPush } from "../SheetPush";

/** What a viewer is drawn in: a sheet over the chat, or on Android a full page with a back arrow. */
export function ViewerSheet(props: SheetProps) {
  const { open, onClose, title, label, trailing, bodyClassName, children } = props;
  if (!androidApp()) return <Sheet {...props} full />;
  return (
    <SheetPush open={open} onClose={onClose} label={label ?? (typeof title === "string" ? title : undefined)} bare>
      <AndroidPageBar title={title} onBack={onClose} trailing={trailing && <div className="-me-2 [&_button:not([aria-pressed=true])]:bg-transparent">{trailing}</div>} />
      <div className={cn("mobile-sheet-body relative min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain pb-[max(var(--m-safe-bottom),16px)]", bodyClassName)}>
        {children}
      </div>
    </SheetPush>
  );
}
