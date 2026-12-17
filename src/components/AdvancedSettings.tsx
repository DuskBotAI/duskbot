import { useState } from "react";
import { api, useStore, type ConfigStatus } from "@/state/store";
import { advancedFeature, advancedModeEnabled } from "@/lib/feature-flags";
import { t } from "@/lib/i18n";
import { friendlyError } from "@/lib/plain-error";
import type { LocaleKey } from "@/locales";
import { ADVANCED_FEATURES, advancedModePatch, type AdvancedFeatureKey, type AdvancedGroup } from "../../shared/advanced-features";
import { SettingRow, SettingsGroup, SettingsRows, Switch } from "./SettingsPrimitives";
import type { SettingGlyphName } from "./ui/SettingGlyph";

const GROUPS: ReadonlyArray<{ id: AdvancedGroup; label: LocaleKey }> = [
  { id: "see", label: "settings.advancedTab.group.see" },
  { id: "controls", label: "settings.advancedTab.group.controls" },
  { id: "developer", label: "settings.advancedTab.group.developer" },
];

const ROWS: Record<AdvancedFeatureKey, { icon: SettingGlyphName; title: LocaleKey; hint: LocaleKey }> = {
  advancedSteps: { icon: "laptop", title: "settings.advancedTab.steps", hint: "settings.advancedTab.steps.hint" },
  advancedContext: { icon: "chart", title: "settings.advancedTab.context", hint: "settings.advancedTab.context.hint" },
  advancedCompactions: { icon: "stack", title: "settings.advancedTab.compactions", hint: "settings.advancedTab.compactions.hint" },
  advancedModelName: { icon: "sparkle", title: "settings.advancedTab.model", hint: "settings.advancedTab.model.hint" },
  advancedTurnUsage: { icon: "droplet", title: "settings.advancedTab.usage", hint: "settings.advancedTab.usage.hint" },
  advancedTurnTiming: { icon: "clock", title: "settings.advancedTab.timing", hint: "settings.advancedTab.timing.hint" },
  advancedStopStep: { icon: "bolt", title: "settings.advancedTab.stopStep", hint: "settings.advancedTab.stopStep.hint" },
  advancedStopInComposer: { icon: "phone", title: "settings.advancedTab.stopButton", hint: "settings.advancedTab.stopButton.hint" },
  advancedTrace: { icon: "server", title: "settings.advancedTab.trace", hint: "settings.advancedTab.trace.hint" },
  acpPlanLines: { icon: "bubble", title: "settings.advancedTab.plans", hint: "settings.advancedTab.plans.hint" },
};

/** The Advanced switches' state and saving, shared by the desktop's tab and the phone's page. */
export function useAdvancedSwitches() {
  const { state, dispatch } = useStore();
  const [error, setError] = useState("");
  const config = state.config;
  const save = async (features: Record<string, boolean>) => {
    setError("");
    try {
      const next: ConfigStatus = await api("/api/config", { method: "PATCH", body: JSON.stringify({ features }) });
      dispatch({ type: "configStatus", config: next });
      // this page is the desktop app's own build for every place; a place's older server drops keys it does not know
      const kept = next.features as Record<string, unknown> | undefined;
      if (Object.entries(features).some(([key, on]) => kept?.[key] !== on)) setError(t("settings.advancedTab.serverBehind"));
    } catch (cause) {
      setError(friendlyError(cause, t("settings.advancedTab.error")));
    }
  };
  const master = advancedModeEnabled(config);
  const groups = GROUPS.map((group) => ({
    id: group.id,
    label: t(group.label),
    rows: ADVANCED_FEATURES.filter((feature) => feature.group === group.id).map((feature) => {
      const on = advancedFeature(config, feature.key);
      // a piece that shows alongside another turns that one on with it
      return {
        key: feature.key, title: t(ROWS[feature.key].title), on,
        hint: feature.needs ? `${t(ROWS[feature.key].hint)} ${t("settings.advancedTab.needs", { name: t(ROWS[feature.needs].title) })}` : t(ROWS[feature.key].hint),
        toggle: () => void save(!on && feature.needs ? { [feature.key]: true, [feature.needs]: true } : { [feature.key]: !on }),
      };
    }),
  }));
  return { error, master, toggleMaster: () => void save(advancedModePatch(!master)), groups };
}

/** Settings > Advanced: the top switch that turns on the usual set, then each piece on its own. Off is normal mode. */
export function AdvancedSwitches() {
  const { error, master, toggleMaster, groups } = useAdvancedSwitches();
  const alert = error ? <p role="alert" className="text-danger">{error}</p> : null;
  return (
    <>
      <SettingsGroup block="advanced">
        <SettingsRows>
          <SettingRow icon="sliders" title={t("settings.advancedMode.title")} subtitle={t("settings.advancedMode.subtitle")} message={alert}>
            <Switch checked={master} aria-label={t("settings.advancedMode.title")} data-advanced-switch="advancedMode" onClick={toggleMaster} />
          </SettingRow>
        </SettingsRows>
      </SettingsGroup>
      {groups.map((group) => (
        <SettingsGroup key={group.id} label={group.label} block={`advanced-${group.id}`}>
          <SettingsRows>
            {group.rows.map((row) => (
              <SettingRow key={row.key} icon={ROWS[row.key].icon} title={row.title} subtitle={row.hint}>
                <Switch checked={row.on} aria-label={row.title} data-advanced-switch={row.key} onClick={row.toggle} />
              </SettingRow>
            ))}
          </SettingsRows>
        </SettingsGroup>
      ))}
    </>
  );
}
