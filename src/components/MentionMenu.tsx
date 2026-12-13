import { useRef, type RefObject } from "react";
import { AppWindow, Bug, File, FileText, MessageSquare, Users } from "../icons";
import type { Bot } from "@/state/store";
import type { TeamPerson } from "@/state/team-people";
import { cn } from "@/lib/cn";
import { t } from "@/lib/i18n";
import { normalizeState } from "@/lib/mascot";
import { mentionRowDescription } from "@/lib/mentions";
import type { RefChoice, RefSection } from "@/lib/mention-refs";
import { BotAvatar } from "./Avatar";
import { ComposerMenuRow } from "./ComposerMenuRow";
import type { MenuMotion } from "./MenuMotion";
import { PersonFace } from "./TeamOwner";
import { DEVS_TAG } from "../../shared/devs-mention";

/** One row of the @ list: a bot, a teammate on a Team Cloud, everyone, the Dusk team (@devs), or (`ref`) a document,
 * artifact, chat or file the message points at. */
export type MentionChoice = { id: string; name: string; bot?: Bot; person?: TeamPerson; all?: { count: number }; devs?: true; ref?: RefChoice };

const SECTION_TITLE = { made: "composer.mention.made", chats: "composer.mention.chats", files: "composer.mention.files" } as const;

function RefGlyph({ choice }: { choice: RefChoice }) {
  const Glyph = choice.value.kind === "document" ? FileText : choice.value.kind === "artifact" ? AppWindow : choice.value.kind === "thread" ? MessageSquare : File;
  return (
    <span className="flex size-6 items-center justify-center rounded-full bg-raised text-ink-secondary">
      <Glyph size={14} aria-hidden="true" />
    </span>
  );
}

const refKind = (choice: RefChoice) => t(choice.value.kind === "document" ? "composer.mention.document" : choice.value.kind === "artifact"
  ? "composer.mention.artifact" : choice.value.kind === "thread" ? "composer.mention.chat" : "composer.mention.file");

/** The last row of every @ list: a message that tags it is a bug report the app sends to the Dusk team. */
export const DEVS_CHOICE: MentionChoice = { id: "__devs__", name: DEVS_TAG, devs: true };

/** The @ list's rows for a Team Cloud's teammates, after the bots. */
export function teammateChoices(people: readonly TeamPerson[]): MentionChoice[] {
  return people.map((person) => ({ id: `person:${person.email}`, name: person.name, person }));
}

/** The composer's @ list, shared by every composer that tags bots. */
export function MentionMenu({ listRef, motion, choices, highlight, everyoneCount, onPick, onHighlight, className }: {
  listRef: RefObject<HTMLDivElement | null>;
  motion: MenuMotion;
  choices: MentionChoice[];
  highlight: number;
  everyoneCount: number;
  onPick: (choice: MentionChoice) => void;
  onHighlight: (index: number) => void;
  className?: string;
}) {
  // the list scrolling under a resting pointer must not steal the keyboard's highlight: only a real move hovers
  const pointer = useRef<{ x: number; y: number } | null>(null);
  if (!motion.shown) return null;
  return (
    <div
      ref={listRef}
      role="listbox"
      aria-label={t("composer.mention.aria")}
      className={cn("popover-surface absolute bottom-full start-2 z-20 mb-2 max-h-72 w-72 origin-bottom-left overflow-x-hidden overflow-y-auto overscroll-contain rounded-[16px] border-[0.5px] border-transparent p-1.5", motion.className, className)} {...motion.exitProps}
    >
      {choices.map((choice, i) => {
        const section: RefSection | undefined = choice.ref?.section;
        const opensSection = section && choices[i - 1]?.ref?.section !== section;
        const heading = opensSection ? (
          <div key={`heading:${section}`} role="presentation" data-mention-section={section}
            className={cn("px-2 pb-1 text-[12px] font-medium tracking-[0.01em] text-ink-tertiary", i === 0 ? "pt-0.5" : "pt-2")}>
            {t(SECTION_TITLE[section])}
          </div>
        ) : null;
        if (choice.ref) {
          return [heading, (
            <ComposerMenuRow
              key={choice.id}
              id={`composer-mention-${i}`}
              data-mention-index={i}
              role="option"
              aria-selected={i === highlight}
              onClick={() => onPick(choice)}
              onPointerMove={(event) => {
                const last = pointer.current;
                pointer.current = { x: event.clientX, y: event.clientY };
                if (!last || (last.x === event.clientX && last.y === event.clientY)) return;
                if (i !== highlight) onHighlight(i);
              }}
              selected={i === highlight}
              icon={<RefGlyph choice={choice.ref} />}
              name={choice.name}
              description={choice.ref.detail || undefined}
              kind={refKind(choice.ref)}
            />
          )];
        }
        const description = choice.person ? "" : choice.devs ? t("composer.mention.devsDesc") : mentionRowDescription(choice.bot ? { kind: "bot", title: choice.bot.title.trim() || (choice.bot.chiefOfStaff ? t("chat.chiefOfStaff") : "") }
          : choice.all ? { kind: "all", count: choice.all.count } : { kind: "everyone", count: everyoneCount });
        return (
          <ComposerMenuRow
            key={choice.id}
            id={`composer-mention-${choice.id}`}
            data-mention-index={i}
            role="option"
            aria-selected={i === highlight}
            onClick={() => onPick(choice)}
            onPointerMove={(event) => {
              const last = pointer.current;
              pointer.current = { x: event.clientX, y: event.clientY };
              if (!last || (last.x === event.clientX && last.y === event.clientY)) return;
              if (i !== highlight) onHighlight(i);
            }}
            selected={i === highlight}
            icon={choice.bot ? (
              <BotAvatar
                bot={choice.bot}
                state={normalizeState(choice.bot.mascotExpression) ?? "happy"}
                size={24}
                animated={i === highlight}
              />
            ) : choice.person ? <PersonFace person={choice.person} size={24} /> : choice.devs ? (
              <span className="flex size-6 items-center justify-center rounded-full bg-raised text-ink-secondary">
                <Bug size={14} aria-hidden="true" />
              </span>
            ) : (
              <span className="flex size-6 items-center justify-center rounded-full bg-raised text-ink-secondary">
                <Users size={14} aria-hidden="true" />
              </span>
            )}
            name={choice.name}
            description={description || undefined}
            kind={choice.bot ? t("composer.mention.agent") : choice.person ? t("composer.mention.person") : choice.devs ? t("composer.mention.devs") : t("composer.mention.channel")}
          />
        );
      })}
    </div>
  );
}
