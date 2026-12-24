import { cn } from "@/lib/cn";
import { t } from "@/lib/i18n";
import { shortModelLabel } from "@/lib/model-friendly";
import { modelName, providerName } from "@/lib/simple-model-menu";
import { useStore, type Bot } from "@/state/store";
import { Icon } from "../Icon";
import { BackupChooser, modelKey, type Backup } from "./BackupAis";

/** Drawn as the pane's ghost select (SelectPill), so it sits in a row beside the others. */
const PILL = cn(
  "group inline-flex h-6 min-w-0 max-w-[160px] shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-ink/6 bg-transparent py-0.5 pl-1.5 pr-1 text-[13px] leading-[18px] tracking-[-0.08px] text-ink",
  "transition-[color,background-color] duration-100 ease-[ease] hover:bg-ink/6 aria-expanded:bg-ink/6",
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
  "disabled:cursor-default disabled:opacity-50 disabled:hover:bg-transparent",
);

function useShortName() {
  const { state } = useStore();
  return (pick: Backup) => {
    const instance = state.instances.find((candidate) => candidate.instanceId === pick.instanceId);
    const option = instance?.models.options.find((candidate) => candidate.id === pick.model);
    return instance && option ? shortModelLabel(option.label, providerName(instance)) : modelName(instance, pick.model);
  };
}

function PillFace({ text }: { text: string }) {
  return (
    <>
      <span className="min-w-0 truncate">{text}</span>
      <Icon name="chevron-down-small" size={10} className="shrink-0 text-ink/[0.66]" />
    </>
  );
}

/** The AI a conversation or a routine runs on when it does not follow its bot's: `value` absent follows the bot. */
export function MainAiPill({ bot, value, onChange, disabled, className }: {
  bot: Bot;
  value: Backup | undefined;
  onChange: (next: Backup | undefined) => void;
  disabled?: boolean;
  className?: string;
}) {
  const short = useShortName();
  const follow = t("model.backup.follow", { name: bot.name });
  const text = value ? short(value) : follow;
  return (
    <BackupChooser
      bot={bot}
      main
      current={value ?? null}
      exclude={new Set()}
      onPick={onChange}
      modes={{ current: value ? null : "automatic", onPick: () => onChange(undefined), follow, none: false }}
      label={t("model.main.rowLabel", { value: text })}
      menuLabel={t("model.choose")}
      disabled={disabled}
      data-panel-action="own-main"
      className={cn(PILL, className)}
    >
      <PillFace text={text} />
    </BackupChooser>
  );
}

/** One conversation's or routine's backup: its bot's (`value` absent), No backup (empty), or one AI of its own. A list
 * set elsewhere keeps its later entries when the first one changes. */
export function BackupPill({ bot, main, value, onChange, disabled, className }: {
  bot: Bot;
  /** The AI it backs up, when not the bot's own. */
  main?: Backup;
  value: Backup[] | undefined;
  onChange: (next: Backup[] | undefined) => void;
  disabled?: boolean;
  className?: string;
}) {
  const short = useShortName();
  const backs = main ?? bot.modelSelection;
  const follow = t("model.backup.follow", { name: bot.name });
  const first = value?.[0];
  const text = value === undefined ? follow : !first ? t("botPanel.backupModel.none")
    : value.length > 1 ? `${short(first)} +${value.length - 1}` : short(first);
  return (
    <BackupChooser
      bot={main ? { ...bot, modelSelection: { ...bot.modelSelection, ...main } } : bot}
      current={first ?? null}
      exclude={new Set([modelKey(backs.instanceId, backs.model)])}
      onPick={(picked) => onChange([picked, ...(value ?? []).slice(1).filter((entry) => modelKey(entry.instanceId, entry.model) !== modelKey(picked.instanceId, picked.model))])}
      modes={{ current: value === undefined ? "automatic" : value.length === 0 ? "none" : null, onPick: (mode) => onChange(mode === "automatic" ? undefined : []), follow }}
      label={t("model.backup.rowLabel", { value: text })}
      disabled={disabled}
      data-panel-action="own-backup"
      className={cn(PILL, className)}
    >
      <PillFace text={text} />
    </BackupChooser>
  );
}
