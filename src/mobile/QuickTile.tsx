import type { GlyphIcon } from "../icons";

export const quickTileCls = "mobile-press relative flex min-h-[72px] min-w-0 flex-1 flex-col items-center justify-center gap-1.5 rounded-[20px] bg-menu px-2 py-3 text-ink disabled:opacity-45";

export function QuickTileFace({ icon: Icon, label }: { icon: GlyphIcon; label: string }) {
  return (
    <>
      <Icon size={22} strokeWidth={1.8} aria-hidden="true" />
      <span className="max-w-full text-center text-[14px] font-medium leading-[18px]">{label}</span>
    </>
  );
}
