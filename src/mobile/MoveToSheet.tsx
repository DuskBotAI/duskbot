import { Check } from "../icons";
import { t } from "@/lib/i18n";
import { haptic } from "./haptics";
import { Sheet } from "./Sheet";
import { SettingsSection } from "./sheets/SettingsRow";

/** Which folder a chat goes in: every folder, then none ("Chats", as the home list heads the chats in no folder). */
export function MoveToSheet({ open, folders, current, onMove, onClose }: {
  open: boolean;
  folders: readonly string[];
  current: string;
  onMove: (folder: string) => void;
  onClose: () => void;
}) {
  const choices = [...folders.map((name) => ({ key: name, label: name })), { key: "", label: t("mobile.home.chats") }];
  return (
    <Sheet open={open} onClose={onClose} title={t("sidebar.grok.moveTo")}>
      <SettingsSection card>
        {choices.map(({ key, label }) => (
          <button key={`folder:${key}`} type="button" data-move-to={key} aria-pressed={current === key}
            onClick={() => { haptic("pick"); if (key !== current) onMove(key); onClose(); }}
            className="mobile-row flex min-h-[52px] w-full items-center gap-3 px-4 py-2 text-left text-[16px] font-medium text-ink">
            <span className="min-w-0 flex-1 truncate">{label}</span>
            {current === key && <Check aria-hidden size={20} />}
          </button>
        ))}
      </SettingsSection>
    </Sheet>
  );
}
