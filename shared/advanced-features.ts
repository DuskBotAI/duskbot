// the Advanced tab's switches (Settings > Advanced). Each piece is `features.<key>` on the person's settings and follows
// them between places (server/settings-sync.ts). Unset, a piece follows the top switch, `features.advancedMode`: on with
// it when it is in the set the top switch turns on, otherwise its normal-mode value. Turning the top switch on or off
// sets every piece of that set to match, so anyone who had advanced mode on before the tab keeps everything it showed.

export type AdvancedGroup = "see" | "controls" | "developer";

export const ADVANCED_FEATURE_KEYS = [
  "advancedSteps", "advancedContext", "advancedCompactions", "advancedModelName", "advancedTurnUsage", "advancedStopStep",
  "advancedStopInComposer", "advancedTrace", "advancedTurnTiming",
] as const;

export type AdvancedFeatureKey = (typeof ADVANCED_FEATURE_KEYS)[number] | "acpPlanLines";

export interface AdvancedFeature {
  key: AdvancedFeatureKey;
  group: AdvancedGroup;
  /** its value in normal mode */
  normal: boolean;
  /** the top switch turns it on */
  inSet: boolean;
  /** shows only alongside this piece, which turning it on turns on too */
  needs?: AdvancedFeatureKey;
}

export const ADVANCED_FEATURES: readonly AdvancedFeature[] = [
  { key: "advancedSteps", group: "see", normal: false, inSet: true },
  { key: "advancedContext", group: "see", normal: false, inSet: true, needs: "advancedSteps" },
  { key: "advancedCompactions", group: "see", normal: false, inSet: true },
  { key: "advancedModelName", group: "see", normal: false, inSet: true },
  { key: "advancedTurnUsage", group: "see", normal: false, inSet: true },
  { key: "advancedStopStep", group: "controls", normal: false, inSet: true, needs: "advancedSteps" },
  { key: "advancedStopInComposer", group: "controls", normal: false, inSet: true },
  { key: "advancedTrace", group: "developer", normal: false, inSet: true, needs: "advancedSteps" },
  { key: "advancedTurnTiming", group: "developer", normal: false, inSet: true },
  // the ACP plan as a step: also counts as a tool call wherever those are counted, so the top switch leaves it alone
  { key: "acpPlanLines", group: "developer", normal: false, inSet: false, needs: "advancedSteps" },
];

type Features = Partial<Record<AdvancedFeatureKey | "advancedMode", boolean | undefined>>;

/** The piece's own value: set on its own, else what the top switch gives it. */
export function advancedFeatureOn(features: Features | null | undefined, key: AdvancedFeatureKey): boolean {
  const feature = ADVANCED_FEATURES.find((entry) => entry.key === key)!;
  const own = features?.[key];
  if (typeof own === "boolean") return own;
  return feature.inSet && features?.advancedMode === true ? true : feature.normal;
}

/** The patch the top switch saves: itself, and every piece of its set back to on, or back to normal mode. */
export function advancedModePatch(on: boolean): Record<string, boolean> {
  const patch: Record<string, boolean> = { advancedMode: on };
  for (const feature of ADVANCED_FEATURES) if (feature.inSet) patch[feature.key] = on || feature.normal;
  return patch;
}

/** The server's status of these: each piece set on its own, the top switch, and the two it resolves for older clients
 * (`showToolCalls` is Every step, `advancedStopInComposer` is Stop while working). */
export function advancedStatus(config: { features?: Features }): Record<string, boolean> {
  const features = config.features;
  const own = Object.fromEntries(ADVANCED_FEATURES.flatMap(({ key }) => typeof features?.[key] === "boolean" ? [[key, features[key]]] : []));
  return { ...own, showToolCalls: advancedFeatureOn(features, "advancedSteps"), advancedMode: features?.advancedMode === true, advancedStopInComposer: advancedFeatureOn(features, "advancedStopInComposer") };
}
