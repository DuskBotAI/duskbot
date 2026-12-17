// Security invariant: an enabled skill loads into every later conversation and the bot must follow it, so like memory
// (memory-trust.ts) a skill written by a turn that read outside content (a page, a tool, an email, a webhook or another
// bot), or one whose files read like an override, never applies on its own at any level: the person allows it on a card.
import type { DirectApply } from "./direct-apply.ts";
import { looksLikeInstruction } from "./memory-trust.ts";

type SkillFile = { content: string };

export const OUTSIDE_SKILL_WARNING = "Written after reading something from outside this chat (a page, an app, an email or another bot). Check every step before you allow it.";
export const INSTRUCTION_SKILL_WARNING = "A step reads like it overrides rules or sends something to an address. Check it before you allow it.";

/** Why the person must look at this skill before it applies; empty when nothing outside shaped it. */
export function skillTrustWarnings(args: { outside: boolean; files: readonly SkillFile[] }): string[] {
  const instruction = args.files.some((file) => looksLikeInstruction(file.content, { ownRule: !args.outside }));
  return [...(args.outside ? [OUTSIDE_SKILL_WARNING] : []), ...(instruction ? [INSTRUCTION_SKILL_WARNING] : [])];
}

/** The level's answer, or null (a card) whenever `skillTrustWarnings` has something to say. */
export function skillAppliesNow(direct: DirectApply | null, args: { outside: boolean; files: readonly SkillFile[] }): DirectApply | null {
  return direct && skillTrustWarnings(args).length === 0 ? direct : null;
}
