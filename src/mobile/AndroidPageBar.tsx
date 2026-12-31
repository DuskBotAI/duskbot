import { t } from "@/lib/i18n";
import { BackGlyph, RoundButton } from "./RoundButton";

/** Android's top app bar on a page of its own: a plain back arrow, then the page's title. */
export function AndroidPageBar({ title, onBack }: { title?: string; onBack: () => void }) {
  return (
    <div className="flex shrink-0 items-center gap-2 px-1 pb-1 pt-[var(--m-safe-top)]">
      <RoundButton size={48} data-page-back="" label={t("mobile.sheet.back")} onClick={onBack} className="bg-transparent">
        <BackGlyph size={22} strokeWidth={2} />
      </RoundButton>
      {title && <div className="min-w-0 flex-1 truncate pe-3 text-[17px] font-semibold text-ink">{title}</div>}
    </div>
  );
}
