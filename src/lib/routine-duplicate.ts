import { runMinutesOf } from "../../shared/routines";
import type { Routine, RoutineInput } from "./routines";

const NAME_LIMIT = 80;
const COPY_SUFFIX = " copy";

/** The request that creates a paused copy of a routine: what it does, when and how, with none of its runs or state. */
export function duplicateRoutineInput(source: Routine): RoutineInput {
  return {
    name: `${source.name.trim().slice(0, NAME_LIMIT - COPY_SUFFIX.length)}${COPY_SUFFIX}`,
    prompt: source.prompt,
    target: source.target,
    botId: source.botId,
    ...(source.groupId ? { groupId: source.groupId } : {}),
    runOn: source.runOn,
    ...(source.modelSelection ? { modelSelection: source.modelSelection } : {}),
    ...(source.fallback ? { fallback: source.fallback } : {}),
    enabled: false,
    schedule: source.schedule,
    durationMinutes: source.durationMinutes,
    ...runMinutesOf(source),
    ...(source.overlap ? { overlap: source.overlap } : {}),
    ...(source.continuity ? { continuity: true } : {}),
    ...(source.runOnStartup ? { runOnStartup: true } : {}),
    ...(source.checks?.length ? { checks: source.checks } : {}),
    ...(source.access ? { access: source.access } : {}),
    ...(source.deliver ? { deliver: source.deliver } : {}),
    ...(source.chain ? { chain: source.chain } : {}),
    ...(source.attachments?.length ? { attachments: source.attachments } : {}),
    ...(source.probe ? { probe: source.probe } : {}),
    ...(source.timing ? { timing: source.timing } : {}),
  };
}
