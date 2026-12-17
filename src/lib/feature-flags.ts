import { t } from "./i18n";
import { ADVANCED_FEATURES, advancedFeatureOn, type AdvancedFeatureKey } from "../../shared/advanced-features";

export interface FeatureFlagConfig {
  features?: { skillAuthoring?: boolean; skillReview?: boolean; skillReviewSteps?: number; showToolCalls?: boolean; advancedMode?: boolean; browser?: boolean; acpPlanLines?: boolean; advancedSteps?: boolean; advancedContext?: boolean; advancedCompactions?: boolean; replySources?: boolean; advancedStopStep?: boolean; advancedStopInComposer?: boolean; advancedTrace?: boolean; advancedModelName?: boolean; advancedTurnUsage?: boolean; advancedTurnTiming?: boolean; claudeUserMcp?: boolean; claudeUserSkills?: boolean; llmThreadTitles?: boolean; quickUpdates?: boolean; skillsLibrary?: boolean; shareLearnedSkills?: "off" | "ask" | "auto"; roomMemoryCapture?: boolean; suggestions?: boolean; artifacts?: boolean; artifactsLink?: "needed" };
  browserEngine?: { kind: "engine" | "unavailable"; reason?: string; installable?: boolean; installing?: boolean; installError?: string };
}

/** a build made with `VITE_DUSK_PHONE_APP=0`: no phone app anywhere */
export function phoneAppHiddenByBuild(): boolean {
  return import.meta.env?.VITE_DUSK_PHONE_APP === "0";
}

/** The phone app (iPhone on the App Store, Android as an APK on dusk.bot): the first run's phone step, Settings → phone,
 * "connect your phone" and every pairing prompt follow this one switch. */
export function phoneAppEnabled(): boolean {
  return !phoneAppHiddenByBuild();
}

/** The first run's phone step and the intro's phone chip. */
export function phoneAppPrompted(): boolean {
  return !phoneAppHiddenByBuild();
}

/** Live calls, off: the call button, its mode menu, the live bar and pill, the "live key needed" prompt and the
 * live key rows in Settings all follow this one switch. The engine stays; a build with `VITE_DUSK_LIVE_CALL=1` brings it back. */
export function liveCallEnabled(): boolean {
  return import.meta.env?.VITE_DUSK_LIVE_CALL === "1";
}

/** Voice calls with the built-in voice: on unless a build sets `VITE_DUSK_VOICE_CALL=0`. */
export function voiceCallsEnabled(): boolean {
  return import.meta.env?.VITE_DUSK_VOICE_CALL !== "0";
}

export function browserAvailable(config: FeatureFlagConfig | null | undefined): boolean {
  return config?.browserEngine?.kind === "engine";
}

export function browserUnavailableReason(config: FeatureFlagConfig | null | undefined): string {
  const engine = config?.browserEngine;
  if (engine?.kind === "unavailable" && engine.installable) return t("browser.notInstalled");
  if (engine?.kind === "unavailable" && engine.reason) return engine.reason;
  return t("browser.noEngine");
}

export function skillAuthoringEnabled(config: FeatureFlagConfig | null | undefined): boolean {
  return config?.features?.skillAuthoring !== false;
}

export const DEFAULT_SKILL_REVIEW_STEPS = 10;
export const MIN_SKILL_REVIEW_STEPS = 3;
export const MAX_SKILL_REVIEW_STEPS = 100;

export function skillReviewEnabled(config: FeatureFlagConfig | null | undefined): boolean {
  return skillAuthoringEnabled(config) && config?.features?.skillReview !== false;
}

export function skillReviewSteps(config: FeatureFlagConfig | null | undefined): number {
  const raw = config?.features?.skillReviewSteps;
  const value = typeof raw === "number" && Number.isFinite(raw) ? Math.round(raw) : DEFAULT_SKILL_REVIEW_STEPS;
  return Math.min(MAX_SKILL_REVIEW_STEPS, Math.max(MIN_SKILL_REVIEW_STEPS, value));
}

export function skillReviewUnavailableEngines(
  bots: ReadonlyArray<{ modelSelection?: { instanceId?: string } }>,
  instances: ReadonlyArray<{ instanceId: string; displayName: string; capabilities?: { backgroundText?: boolean; agentsMcp?: boolean } }>,
): string[] {
  const used = new Set(bots.map((bot) => bot.modelSelection?.instanceId).filter(Boolean));
  return [...new Set(instances
    .filter((instance) => used.has(instance.instanceId))
    .filter((instance) => instance.capabilities?.backgroundText !== true || instance.capabilities?.agentsMcp !== true)
    .map((instance) => instance.displayName))];
}

export function parseSkillReviewSteps(value: string): number | null {
  const trimmed = value.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const steps = Number(trimmed);
  return steps >= MIN_SKILL_REVIEW_STEPS && steps <= MAX_SKILL_REVIEW_STEPS ? steps : null;
}

export function builtInBrowserEnabled(config: FeatureFlagConfig | null | undefined): boolean {
  return config?.features?.browser === true;
}

/** Every step a bot takes on its own row, under the turn's Working for line (Settings > Advanced). The server's status
 * sends `showToolCalls` as that piece's value. */
export function showToolCallsEnabled(config: FeatureFlagConfig | null | undefined): boolean {
  return config?.features?.showToolCalls === true || advancedFeatureOn(config?.features, "advancedSteps");
}

/** The Advanced tab's top switch; each piece reads its own value with `advancedFeature`. */
export function advancedModeEnabled(config: FeatureFlagConfig | null | undefined): boolean {
  return config?.features?.advancedMode === true;
}

/** One of the Advanced tab's pieces; one that shows alongside another (the context size on the steps' line) is off
 * without it. */
export function advancedFeature(config: FeatureFlagConfig | null | undefined, key: AdvancedFeatureKey): boolean {
  const needs = ADVANCED_FEATURES.find((entry) => entry.key === key)?.needs;
  return advancedFeatureOn(config?.features, key) && (!needs || advancedFeatureOn(config?.features, needs));
}

/** While a turn runs the composer's call button is Stop (Settings > Advanced > Stop while working); the server resolves
 * it from advanced mode unless set on its own. */
export function composerStopEnabled(config: FeatureFlagConfig | null | undefined): boolean {
  return advancedFeature(config, "advancedStopInComposer");
}

export function claudeUserMcpEnabled(config: FeatureFlagConfig | null | undefined): boolean {
  return config?.features?.claudeUserMcp === true;
}

export function claudeUserSkillsEnabled(config: FeatureFlagConfig | null | undefined): boolean {
  return config?.features?.claudeUserSkills === true;
}

export function llmThreadTitlesEnabled(config: FeatureFlagConfig | null | undefined): boolean {
  return config?.features?.llmThreadTitles !== false;
}

export function quickUpdatesEnabled(config: FeatureFlagConfig | null | undefined): boolean {
  return config?.features?.quickUpdates !== false;
}

/** Artifacts (Settings > Artifacts, the bot panel's Artifacts line, the chat's artifact card): on when the server reports
 * them (on unless DUSK_ARTIFACTS=0, and hidden while the account service offers none). */
export function artifactsEnabled(config: FeatureFlagConfig | null | undefined): boolean {
  return config?.features?.artifacts === true;
}

/** A self-hosted server waiting for its owner's app to link it to their dusk account before artifacts can save. */
export function artifactsLinkNeeded(config: FeatureFlagConfig | null | undefined): boolean {
  return config?.features?.artifactsLink === "needed";
}

export function skillsLibraryEnabled(config: FeatureFlagConfig | null | undefined): boolean {
  return config?.features?.skillsLibrary === true;
}

export function shareLearnedSkillsMode(config: FeatureFlagConfig | null | undefined): "off" | "ask" | "auto" {
  if (!skillsLibraryEnabled(config)) return "off";
  return config?.features?.shareLearnedSkills ?? "ask";
}

export function roomMemoryCaptureEnabled(config: FeatureFlagConfig | null | undefined): boolean {
  return config?.features?.roomMemoryCapture !== false;
}
