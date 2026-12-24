import type { ReactNode } from "react";
import { Bug, ChartColumn, FileText, Gauge, Hourglass, Layers, ListChecks, SlidersHorizontal, Sparkles, Square, Timer } from "../../icons";
import { t } from "@/lib/i18n";
import { useAdvancedSwitches } from "@/components/AdvancedSettings";
import type { AdvancedFeatureKey } from "../../../shared/advanced-features";
import { Sheet } from "../Sheet";
import { SettingsSection, SettingsSwitch } from "./SettingsRow";

const ICONS: Record<AdvancedFeatureKey, ReactNode> = {
  advancedSteps: <Layers />, advancedContext: <Gauge />, advancedCompactions: <FileText />, advancedModelName: <Sparkles />, advancedTurnUsage: <ChartColumn />, advancedTurnTiming: <Timer />,
  advancedStopStep: <Square />, advancedStopInComposer: <Hourglass />, advancedTrace: <Bug />, acpPlanLines: <ListChecks />,
};

/** The phone's Settings > Advanced: the desktop tab's switches, which follow the person to every place of theirs. */
export function AdvancedPage({ onClose }: { onClose: () => void }) {
  const { error, master, toggleMaster, groups } = useAdvancedSwitches();
  return (
    <Sheet open onClose={onClose} title={t("settings.pane.advanced")}>
      <div className="flex flex-col pb-6">
        <SettingsSection card hint={error ? <span role="alert" className="text-danger">{error}</span> : undefined}>
          <SettingsSwitch icon={<SlidersHorizontal />} label={t("settings.advancedMode.title")} detail={t("settings.advancedMode.subtitle")}
            checked={master} onChange={toggleMaster} data-advanced-switch="advancedMode" />
        </SettingsSection>
        {groups.map((group) => (
          <SettingsSection key={group.id} card title={group.label}>
            {group.rows.map((row) => (
              <SettingsSwitch key={row.key} icon={ICONS[row.key]} label={row.title} detail={row.hint} checked={row.on}
                onChange={row.toggle} data-advanced-switch={row.key} />
            ))}
          </SettingsSection>
        ))}
      </div>
    </Sheet>
  );
}
