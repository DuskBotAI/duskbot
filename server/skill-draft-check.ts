import { parseSkillMd } from "../shared/skill-md.ts";

/** A skill a bot writes on its own holds only the non-obvious rules: anything longer is general knowledge or a log of today. */
export const DRAFT_BODY_MAX_CHARS = 3_000;
export const DRAFT_BODY_MAX_LINES = 50;
/** What the person asked to have learned (/learn, save this run) may carry more of its source. */
export const ASKED_BODY_MAX_CHARS = 6_000;
export const ASKED_BODY_MAX_LINES = 100;
export const DRAFT_DESCRIPTION_MAX = 200;
const CODE_BLOCK_MAX_LINES = 25;
const CODE_TOTAL_MAX_LINES = 40;

export interface DraftNeighbour {
  name: string;
  description: string;
  archived?: boolean;
}

export interface DraftAutomation {
  name: string;
  instructions: string;
}

export interface DraftCheckInput {
  action: "create" | "update";
  skillMd: string;
  /** The SKILL.md an update replaces. */
  previous?: string | null;
  /** The bot's other skills, the target of an update excluded. */
  skills: readonly DraftNeighbour[];
  automations: readonly DraftAutomation[];
  asked?: boolean;
}

export type DraftVerdict = { ok: true } | { ok: false; reason: string };

const GENERIC_HEADING = /^#{1,6}\s*(?:overview|introduction|background|about(?: this skill)?|what is\b.*|conclusion|summary|key concepts|fundamentals|basics|best practices|general tips|tips and tricks|further reading|resources|glossary|why this matters)\s*:?\s*$/im;
const TUTORIAL = /\b(?:in this (?:skill|guide|tutorial)|this (?:guide|tutorial) (?:will|covers|explains|shows)|let'?s (?:start|begin|dive)|step[- ]by[- ]step guide|for beginners|you will learn|(?:is|are) an? (?:popular|powerful|widely[- ]used|open[- ]source) (?:\w+ ){0,2}(?:library|framework|tool|language))\b/i;

const STOP = new Set(("the and for with that this from into your their about when what how its are was were has have had not but all any can "
  + "will use uses using used each one more most other some such only own same than too very just also then them they you our out get "
  + "gets make makes made does done doing via per new skill skills work job jobs task tasks thing things way ways person people bot").split(" "));

export function draftWords(text: string): Set<string> {
  return new Set(text.toLowerCase().split(/[^a-z0-9]+/)
    .map((word) => (word.length > 4 && word.endsWith("s") && !word.endsWith("ss") ? word.slice(0, -1) : word))
    .filter((word) => word.length >= 3 && !STOP.has(word)));
}

function overlap(a: Set<string>, b: Set<string>): { jaccard: number; covered: number } {
  if (!a.size || !b.size) return { jaccard: 0, covered: 0 };
  let shared = 0;
  for (const word of a) if (b.has(word)) shared += 1;
  return { jaccard: shared / (a.size + b.size - shared), covered: shared / a.size };
}

const bodySize = (body: string) => ({ chars: body.trim().length, lines: body.split("\n").filter((line) => line.trim()).length });

function codeLines(body: string): { longest: number; total: number } {
  let longest = 0, total = 0, open = false, run = 0;
  for (const line of body.split("\n")) {
    if (/^\s*(?:```|~~~)/.test(line)) {
      if (open) {
        longest = Math.max(longest, run);
        total += run;
      }
      open = !open;
      run = 0;
    } else if (open) run += 1;
  }
  return { longest, total };
}

/** The skill this draft repeats: one whose name and description say the same kind of work. */
export function sameWorkAs(name: string, description: string, skills: readonly DraftNeighbour[]): DraftNeighbour | null {
  const draft = draftWords(`${name.replace(/-/g, " ")} ${description}`);
  const draftName = draftWords(name.replace(/-/g, " "));
  for (const skill of skills) {
    if (skill.name === name) return skill;
    const other = draftWords(`${skill.name.replace(/-/g, " ")} ${skill.description}`);
    const otherName = draftWords(skill.name.replace(/-/g, " "));
    const names = overlap(draftName, otherName);
    if (overlap(draft, other).jaccard >= 0.5 || (draftName.size >= 2 && otherName.size >= 2 && names.jaccard >= 0.67)) return skill;
  }
  return null;
}

/** The automation this draft restates: its name matches, or its instructions already hold what the draft is about. */
export function automationFor(name: string, description: string, automations: readonly DraftAutomation[]): DraftAutomation | null {
  const draft = draftWords(`${name.replace(/-/g, " ")} ${description}`);
  const draftName = draftWords(name.replace(/-/g, " "));
  if (draft.size < 2) return null;
  for (const automation of automations) {
    const titled = draftWords(automation.name);
    if (draftName.size >= 2 && overlap(draftName, titled).jaccard >= 0.5) return automation;
    if (draft.size >= 3 && overlap(draft, draftWords(`${automation.name} ${automation.instructions}`)).covered >= 0.7) return automation;
  }
  return null;
}

export function checkSkillDraft(input: DraftCheckInput): DraftVerdict {
  const parsed = parseSkillMd(input.skillMd);
  if ("error" in parsed) return { ok: true };
  const fail = (reason: string): DraftVerdict => ({ ok: false, reason });
  if (input.action === "create") {
    const automation = automationFor(parsed.name, parsed.description, input.automations);
    if (automation) return fail(`the automation "${automation.name}" already does this work and its instructions hold the steps: change that automation instead of saving a skill`);
    const twin = sameWorkAs(parsed.name, parsed.description, input.skills);
    if (twin) return fail(`the skill "${twin.name}"${twin.archived ? " (archived)" : ""} already covers this kind of work: update it with action="update" instead of creating another`);
  }
  if (parsed.description.length > DRAFT_DESCRIPTION_MAX) return fail(`the description is over ${DRAFT_DESCRIPTION_MAX} characters: say in one sentence when to use the skill`);
  const heading = GENERIC_HEADING.exec(parsed.body);
  if (heading) return fail(`"${heading[0].trim()}" is general background: drop it and keep only the rules and steps specific to this person or task`);
  const tutorial = TUTORIAL.exec(parsed.body);
  if (tutorial) return fail(`"${tutorial[0]}" reads as a tutorial: the model already knows the basics, keep only the non-obvious rules`);
  const code = codeLines(parsed.body);
  if (code.longest > CODE_BLOCK_MAX_LINES || code.total > CODE_TOTAL_MAX_LINES) {
    return fail(`the code samples run ${code.total} lines: keep only the exact commands this task needs, not example code`);
  }
  const size = bodySize(parsed.body);
  const before = input.action === "update" && input.previous ? parseSkillMd(input.previous) : null;
  const was = before && !("error" in before) ? bodySize(before.body) : { chars: 0, lines: 0 };
  const maxChars = Math.max(input.asked ? ASKED_BODY_MAX_CHARS : DRAFT_BODY_MAX_CHARS, was.chars);
  const maxLines = Math.max(input.asked ? ASKED_BODY_MAX_LINES : DRAFT_BODY_MAX_LINES, was.lines);
  if (size.chars > maxChars || size.lines > maxLines) {
    return fail(`the skill is ${size.chars} characters in ${size.lines} lines (at most ${maxChars} in ${maxLines}): cut general knowledge and keep only the conditions, rules and steps the model would get wrong without it`);
  }
  return { ok: true };
}
