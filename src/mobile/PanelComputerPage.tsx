import type { ReactNode } from "react";
import { t } from "@/lib/i18n";
import { SheetPush } from "./SheetPush";

/** A bot's or a room's computer as a page of its own over its settings, where the panel has no tabs. */
export function PanelComputerPage({ open, onClose, children }: { open: boolean; onClose: () => void; children: ReactNode }) {
  return (
    <SheetPush open={open} onClose={onClose} title={t("mobile.chat.computer")} pageId="panel:computer">
      <div className="mobile-panel-sheet px-4 pb-8 pt-2">{children}</div>
    </SheetPush>
  );
}
