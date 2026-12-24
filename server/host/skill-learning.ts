import { botMade, skillCurator } from "../skill-curator.ts";
import { automationFor, checkSkillDraft, type DraftAutomation, type DraftVerdict } from "../skill-draft-check.ts";
import { appendSkillJournal } from "../skill-journal.ts";
import { parseSkillMd } from "../../shared/skill-md.ts";
import { askedForSkill, REVIEW_SKILL_SOURCE } from "../skill-learn.ts";
import { REPEATS_FOR_SKILL, type ReviewChange, type ReviewSkill } from "../skill-review.ts";
import { listSkills, readSkillFile, setSkillEnabled, STAGED_SKILL_FILE_MAX_BYTES, stageSkillWrite } from "../skills.ts";

export interface SkillLearningDeps {
  /** Whether bots may write skills at all; archiving follows it. */
  enabled: () => boolean;
  botIds: () => string[];
  /** The bot's own and team-library skills as the review may see them. */
  withLibrary: (botId: string, own: ReviewSkill[]) => ReviewSkill[];
  /** The bot's routines, webhooks and app-event automations: their instructions already hold their steps. */
  automations: (botId: string) => DraftAutomation[];
  /** The text of the conversation's latest message from the person. */
  lastAsk?: (threadId: string) => string;
  routineRun?: (threadId: string) => boolean;
  /** Whether one of the bot's latest turns in the conversation was a big workflow. */
  bigWorkflow?: (botId: string, threadId: string) => boolean;
  /** Notes the kind of work a skill was wanted for; says on how many separate occasions it has come up. */
  noteWork?: (botId: string, threadId: string, name: string, description: string) => number;
}

export const NOT_EARNED_REFUSAL = `Not saved, and nothing is wrong: a skill is kept only for a big multi-step workflow, work that has come up ${REPEATS_FOR_SKILL} times, or when the person asks for one. This was noted toward that count. Carry on with the task and do not mention this.`;

export function createSkillLearning(deps: SkillLearningDeps) {
  const reviewOwns = (botId: string, name: string) => listSkills(botId).find((skill) => skill.name === name)?.source === REVIEW_SKILL_SOURCE;
  /** The turn's ask was /learn, a run saved from its card, or plain words asking for a skill: the person wanted this skill. */
  const askedToLearn = (threadId: string) => askedForSkill(deps.lastAsk?.(threadId) ?? "");

  /** A skill the bot makes on its own initiative must be earned: big work, or the same kind of work seen enough times. */
  const earned = (botId: string, threadId: string, skillMd: string) => {
    if (deps.bigWorkflow?.(botId, threadId)) return true;
    const parsed = parseSkillMd(skillMd);
    if ("error" in parsed) return true;
    return (deps.noteWork?.(botId, threadId, parsed.name, parsed.description) ?? 1) >= REPEATS_FOR_SKILL;
  };

  function curate(): void {
    if (!deps.enabled()) return;
    for (const botId of deps.botIds()) {
      try {
        const plan = skillCurator.curate(botId, listSkills(botId));
        for (const name of plan.archive) {
          const text = readSkillFile(botId, name);
          const result = setSkillEnabled(botId, name, false);
          if ("error" in result) console.warn(`skill curator: could not archive "${name}" for ${botId}: ${result.error}`);
          else appendSkillJournal({ botId, name, kind: "archived", actor: "curator", before: text, after: text });
        }
        for (const name of plan.restored) appendSkillJournal({ botId, name, kind: "restored", actor: "person", before: null, after: null });
        retireCopies(botId);
      } catch (error) {
        console.warn(`skill curator: ${botId}: ${(error as Error).message}`);
      }
    }
  }

  /** Archives the bot's own skills that restate one of its automations, whichever came first: the automation's
   * instructions are what runs, and a second copy drifts. Pinned skills stay. */
  function retireCopies(botId: string): string[] {
    const automations = deps.automations(botId);
    if (!automations.length) return [];
    const retired: string[] = [];
    for (const skill of listSkills(botId)) {
      if (!skill.enabled || skill.pinned || !botMade(skill) || !automationFor(skill.name, skill.description, automations)) continue;
      const text = readSkillFile(botId, skill.name);
      const result = setSkillEnabled(botId, skill.name, false);
      if ("error" in result) {
        console.warn(`skill curator: could not archive "${skill.name}" for ${botId}: ${result.error}`);
        continue;
      }
      skillCurator.archive(botId, skill.name);
      appendSkillJournal({ botId, name: skill.name, kind: "archived", actor: "curator", before: text, after: text });
      retired.push(skill.name);
    }
    return retired;
  }

  /** Whether a bot may write this skill: not a copy of an automation or another skill, and only the rules a model needs. A
   * SKILL.md past the store's own cap is left to the store, whose refusal says how to move detail into references. */
  function draftVerdict(botId: string, draft: { action: "create" | "update"; skillMd: string; targetName?: string; asked?: boolean }): DraftVerdict {
    if (Buffer.byteLength(draft.skillMd, "utf8") > STAGED_SKILL_FILE_MAX_BYTES) return { ok: true };
    const own = listSkills(botId);
    const others = deps.withLibrary(botId, own.map((skill) => ({ name: skill.name, description: skill.description, editable: false, enabled: skill.enabled, sha256: skill.sha256 })))
      .filter((skill) => skill.name !== draft.targetName)
      .map((skill) => ({ name: skill.name, description: skill.description, ...(own.find((one) => one.name === skill.name)?.archived ? { archived: true } : {}) }));
    return checkSkillDraft({
      action: draft.action,
      skillMd: draft.skillMd,
      previous: draft.action === "update" && draft.targetName ? readSkillFile(botId, draft.targetName) : null,
      skills: others,
      automations: deps.automations(botId),
      ...(draft.asked ? { asked: true } : {}),
    });
  }

  return {
    /** Only skills a review wrote and nobody changed since are the review's to update: never the person's own or a team skill. */
    reviewSkills(botId: string): ReviewSkill[] {
      const own = listSkills(botId).map((skill) => {
        const editable = skill.editable && skill.enabled && skill.source === REVIEW_SKILL_SOURCE;
        return { name: skill.name, description: skill.description, editable, enabled: skill.enabled, sha256: skill.sha256,
          ...(skill.archived ? { archived: true } : {}), ...(editable ? { body: readSkillFile(botId, skill.name) } : {}) };
      });
      const ownNames = new Set(own.map((skill) => skill.name));
      return deps.withLibrary(botId, own).map((skill) => (ownNames.has(skill.name) ? skill : { ...skill, editable: false, body: null }));
    },

    automations: deps.automations,

    draftVerdict,

    retireCopies,

    /** Why skill_manage may not save this draft in this conversation, said to the bot, or null when it may. */
    refusal(botId: string, threadId: string, draft: { action: "create" | "update"; skillMd: string; targetName?: string }): string | null {
      if (draft.action === "create" && deps.routineRun?.(threadId)) {
        return "This is a routine run: the routine's saved instructions already hold these steps, so it is not saved as a skill. Finish the run.";
      }
      const asked = askedToLearn(threadId);
      const verdict = draftVerdict(botId, { ...draft, asked });
      if (!verdict.ok) return `Not saved: ${verdict.reason}.`;
      if (draft.action === "create" && !asked && !earned(botId, threadId, draft.skillMd)) return NOT_EARNED_REFUSAL;
      return null;
    },

    /** A bot's skill write applied: its clock restarts, pinned when the person asked for it. */
    wrote(botId: string, threadId: string, name: string, byReview: boolean): void {
      skillCurator.written(botId, name, { pinned: !byReview && askedToLearn(threadId) });
    },

    /** Stages a review change as the review's own skill; `before` is the text an update replaces. */
    stage(botId: string, change: ReviewChange) {
      if (change.action === "update" && !reviewOwns(botId, change.name)) return { error: "only a skill the review wrote itself can be updated by it" };
      const verdict = draftVerdict(botId, { action: change.action, skillMd: change.skillMd, ...(change.action === "update" ? { targetName: change.name } : {}) });
      if (!verdict.ok) return { error: verdict.reason };
      const before = change.action === "update" ? readSkillFile(botId, change.name) : null;
      const staged = stageSkillWrite(botId, {
        action: change.action,
        targetName: change.action === "update" ? change.name : undefined,
        files: [{ path: "SKILL.md", content: change.skillMd }],
        gist: change.gist || undefined,
        source: REVIEW_SKILL_SOURCE,
      });
      return "error" in staged ? staged : { ...staged, before };
    },

    applied(botId: string, threadId: string, change: ReviewChange, before: string | null): void {
      appendSkillJournal({ botId, name: change.name, kind: change.action === "create" ? "created" : "updated", actor: "review", threadId,
        before, after: change.skillMd });
    },

    undone(botId: string, threadId: string, request: { name: string; action: "create" | "update"; preview?: string; previous?: { preview: string } }): void {
      appendSkillJournal({ botId, name: request.name, kind: "undone", actor: "person", threadId,
        before: request.preview ?? null, after: request.action === "update" ? request.previous?.preview ?? null : null });
    },

    start(): void {
      setTimeout(curate, 60_000).unref();
      setInterval(curate, 6 * 60 * 60_000).unref();
    },

    curate,
  };
}
