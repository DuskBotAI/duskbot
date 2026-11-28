import { memo, useState, type ReactNode } from "react";
import { lowerFirst, upperFirst } from "../lib/lower-first";
import { ChevronDown, Send, ShieldCheck, TriangleAlert } from "../icons";
import { useStore, type Bot, type Message } from "@/state/store";
import { cn } from "@/lib/cn";
import { t, tFromServer } from "@/lib/i18n";
import type { LocaleKey } from "@/locales";
import { SkillRequestPreview } from "@/components/SkillRequestPreview";
import { RevealedText } from "@/components/RevealedText";
import { AppActionLogo, titledCard, toolLabel } from "./ApprovalCard";
import { appActionLine } from "@/lib/app-action";
import { AskDetail, CARD_BUTTON_MD, CardTitlebar, cardPrimary, cardSecondary, cardTertiary, type Asker } from "./AskCard";
import { BotAvatar } from "./Avatar";
import { outboundSummary } from "@/lib/approval-summary";
import { reviewedSkillSha256 } from "../../shared/skill-request";
import { routineSetsScript } from "../../shared/routine-request";
import { useOwnerOrAdmin } from "@/lib/use-owner-or-admin";
import { useInboxOrigin } from "./InboxLine";
import { yourComputerAsk } from "@/lib/your-computer";
import { checkDraftEdits, checkDraftOf, CheckReviewView, draftEdits, draftOf, EmailReviewView, MessageReviewView, messageDraftEdits, messageDraftOf, PurchaseSummaryView, QboReviewView, useCheckDraft, useEmailDraft } from "./ReviewCards";
import type { EmailEdits, EmailReview } from "../../shared/email-review";
import type { MessageEdits, MessageReview } from "../../shared/message-review";
import type { CheckEdits, CheckReview } from "../../shared/check-extract";

interface ApprovalLabels {
  [tool: string]: LocaleKey;
}

export interface Pending {
  message: Message;
  requestId: string;
  tool: string;
  allowKey?: string;
  allowSession?: boolean;
  allowTask?: boolean;
  commandAllowlist?: { command: string; cwd: string; providerInstanceId: string };
  detail: string;
  held?: string;
  heldCode?: string;
}

/** Security: the persisted payload is the marker; provider-authored tool names can collide with ours. */
export function isRoutineApproval(pending: Pending): boolean {
  return Boolean(pending.message.card?.routineRequest);
}

export function isSkillApproval(pending: Pending): boolean {
  return Boolean(pending.message.card?.skillRequest);
}

export function isProfileApproval(pending: Pending): boolean {
  return Boolean(pending.message.card?.profileRequest);
}

export function pendingApprovals(messages: Message[]): Pending[] {
  return messages
    // A routine card left open from before Triggers v2 can't be confirmed: trigger changes apply on their own. A script
    // check still waits on the person's Confirm.
    .filter((m) => m.kind === "options" && m.card?.requestId && m.card.tool && !m.card.answered && !m.card.dismissed && !m.card.expired
      && (!m.card.routineRequest || routineSetsScript(m.card.routineRequest.operation)))
    .map((m) => ({
      message: m,
      requestId: m.card!.requestId!,
      tool: m.card!.tool!,
      allowKey: m.card!.allowKey,
      allowSession: m.card!.allowSession,
      allowTask: m.card!.allowTask,
      commandAllowlist: m.card!.commandAllowlist,
      detail: m.card!.subtitle,
      held: m.card!.held,
      heldCode: m.card!.heldCode,
    }));
}

export function spokenApprovalPrompt(pending: Pending, requester: string): string {
  const ask = yourComputerAsk(pending.message.card, requester);
  if (ask) return `${requester}: ${ask.line}`;
  const card = pending.message.card;
  if (card && titledCard(card)) return `${requester}: ${card.title} review the details and choose ${card.options[0]} or ${card.options[1] ?? "cancel"}.`;
  const appLine = card && !outboundSummary(card) ? appActionLine(card) : undefined;
  if (appLine) return t("approval.voice.app", { requester, action: lowerFirst(appLine) });
  const isSkillRequest = isSkillApproval(pending);
  const isProfileRequest = isProfileApproval(pending);
  if (isSkillRequest) {
    const updating = pending.message.card?.skillRequest?.action === "update";
    const title = pending.message.card?.title.trim() || t(
      updating ? "approval.voice.defaultUpdateSkill" : "approval.voice.defaultEnableSkill",
    );
    return t("approval.voice.skill", {
      requester,
      title: `${title}${/[.!?]$/.test(title) ? "" : "."}`,
      action: t(updating ? "approval.voice.actionUpdate" : "approval.voice.actionEnable"),
    });
  }
  if (isProfileRequest) {
    const title = pending.message.card?.title.trim() || t("approval.voice.defaultUpdateProfile");
    return t("approval.voice.profile", { requester, title });
  }
  return t("approval.voice.command", { requester, tool: lowerFirst(toolLabel(pending.tool)), detail: pending.detail });
}

function label(pending: Pending): string {
  const card = pending.message.card;
  if (card && titledCard(card)) return card.title;
  if (isSkillApproval(pending)) {
    return pending.message.card?.skillRequest?.action === "update"
      ? t("approval.label.updateSkill")
      : t("approval.label.enableSkill");
  }
  if (isProfileApproval(pending)) {
    return t("approval.label.confirmProfileChange");
  }
  const nice: ApprovalLabels = {
    Bash: "approval.label.commandRequested",
    shell: "approval.label.commandRequested",
    Read: "approval.label.fileReadRequested",
    Write: "approval.label.fileChangeRequested",
    Edit: "approval.label.fileChangeRequested",
    edit: "approval.label.fileChangeRequested",
  };
  const key = nice[pending.tool];
  return key ? t(key) : t("approval.label.requested");
}

const COMMAND_TOOLS = new Set(["Bash", "shell"]);

/** The card's question without the asker's name, which its titlebar already shows: "Wants to send an email". */
export function questionUnderName(line: string, name: string | undefined): string {
  return name && line.startsWith(`${name} `) ? upperFirst(line.slice(name.length + 1)) : line;
}

/** A command or structured input reads in mono; a message, an email or a note reads as prose. */
function readsAsCode(tool: string, text: string): boolean {
  return COMMAND_TOOLS.has(tool) || /^\s*[[{]/.test(text);
}

function isDurable(pending: Pending): boolean {
  const card = pending.message.card;
  return isSkillApproval(pending) || isProfileApproval(pending) ||
    titledCard(card) || Boolean(card?.modelRequest);
}

/** A cloud bot's Mac card ends its subtitle with why it asks: that line reads as words, not as part of the command. */
function macReason(tool: string, detail: string): { what: string; reason: string } | undefined {
  if (!tool.startsWith("mac_")) return undefined;
  const lines = detail.split("\n");
  if (lines.length < 2) return undefined;
  return { what: lines.slice(0, -1).join("\n"), reason: lines.at(-1)! };
}

/** What will happen, in plain words; the command shown whole when it is what will run, and everything the card holds
 * behind Details. */
function approvalWords(pending: Pending, botName?: string): { line: string; summary?: string; inline?: string; detail: string } {
  const card = pending.message.card;
  const outbound = card ? outboundSummary(card) : undefined;
  const ask = yourComputerAsk(card, botName ?? t("approval.someone"));
  const detail = (pending.commandAllowlist?.command ?? ask?.detail ?? pending.detail).trim();
  if (card?.purchase) return { line: t("purchase.title"), detail: "" };
  if (card?.qboReview) return { line: "Post to QuickBooks?", detail: "" };
  if (card?.outboundRequest?.purchase) return { line: t("purchase.title"), ...(outbound?.summary ? { summary: outbound.summary } : {}), inline: detail, detail: "" };
  if (card?.email) return { line: t("emailReview.title"), detail: "" };
  if (card?.messageReview) return { line: t(card.messageReview.post ? "messageReview.postTitle" : "messageReview.title"), detail: "" };
  if (outbound) return { line: outbound.headline, ...(outbound.summary ? { summary: outbound.summary } : {}), detail };
  if (ask) return { line: ask.line, detail };
  // a connected app's call reads as what it does; its raw input folds behind Details
  const appLine = appActionLine(card);
  if (appLine) return { line: appLine, detail };
  if (card?.mcpRequest) return { line: card.title, inline: detail, detail };
  if (isDurable(pending)) return { line: label(pending), detail };
  const action = COMMAND_TOOLS.has(pending.tool) ? t("approval.tool.runCommand") : toolLabel(pending.tool);
  const mac = macReason(pending.tool, detail);
  if (mac && botName) return { line: t("approval.card.namedWantsTo", { name: botName, action: lowerFirst(action) }), summary: mac.reason, inline: mac.what, detail: mac.what };
  return { line: botName ? t("approval.card.namedWantsTo", { name: botName, action: lowerFirst(action) }) : label(pending), inline: detail, detail };
}

/** An inbox's copy names the conversation it was asked in, as the way back there. */
function CopyOrigin({ message }: { message: Message }) {
  const origin = useInboxOrigin(message);
  if (!origin) return null;
  return (
    <button type="button" onClick={origin.open} aria-label={origin.hint} title={origin.hint}
      className="-ms-1 min-w-0 shrink truncate rounded-md px-1 text-[13px] leading-[18px] text-ink-tertiary hover:bg-ink/[0.06] hover:text-ink-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus">
      · {origin.label}
    </button>
  );
}

/** Grok's permission card: who asks in the titlebar, the question, the command in a quiet block, three answers. */
export const PendingApprovalPanel = memo(function PendingApprovalPanel({
  pending,
  count,
  index,
  botName,
  asker,
  actions,
  more,
}: {
  pending: Pending;
  count: number;
  index: number;
  botName?: string;
  /** The bot that asks, whose face leads the card. */
  asker?: Asker;
  actions?: ReactNode;
  more?: ReactNode;
  locale?: string;
}) {
  const [open, setOpen] = useState(false);
  const outbound = pending.message.card ? outboundSummary(pending.message.card) : undefined;
  const review = pending.message.card?.purchase || pending.message.card?.qboReview || pending.message.card?.email || pending.message.card?.messageReview || pending.message.card?.checkReview;
  const buys = Boolean(review || pending.message.card?.outboundRequest?.purchase);
  const heldNote = buys ? undefined : outbound?.opaque && pending.heldCode === "approval.held.outbound"
    ? t("approval.opaqueCode")
    : tFromServer(pending.heldCode, pending.held);
  const { line: asked, summary, inline, detail } = approvalWords(pending, botName ?? asker?.name);
  const line = questionUnderName(asked, botName ?? asker?.name);
  const detailsId = `approval-details-${pending.requestId}`;
  const hidden = detail && detail !== inline ? detail : "";
  const skill = pending.message.card?.skillRequest;
  const icon = asker
    ? <BotAvatar bot={asker} state="happy" size={14} animated={false} motion="none" motionKey={0} label="" />
    : <ShieldCheck size={12} aria-hidden="true" />;
  const source = asker?.name ?? botName ?? t("approval.someone");
  return (
    <div
      role="region"
      aria-label={
        isSkillApproval(pending)
          ? t("approval.aria.pendingSkill")
          : isRoutineApproval(pending)
            ? t("approval.aria.pendingRoutine")
            : isProfileApproval(pending)
              ? t("approval.aria.pendingProfile")
              : t("approval.aria.pending")
      }
      data-ask-card="approval"
    >
      <CardTitlebar icon={icon} label={<>{source}{pending.message.inbox?.origin && <> <CopyOrigin message={pending.message} /></>}</>} trailing={(count > 1 || hidden || skill || more) ? <>
        {count > 1 && (
          <span className="shrink-0 rounded-full bg-ink/[0.06] px-2 text-[12px] leading-5 tabular-nums text-ink-secondary">
            {t("approval.position", { index: index + 1, count })}
          </span>
        )}
        {(hidden || skill || more) && (
          <button
            type="button"
            aria-expanded={open}
            aria-controls={detailsId}
            aria-label={open ? t("approval.applied.hideDetails") : t("approval.applied.details")}
            title={open ? t("approval.applied.hideDetails") : t("approval.applied.details")}
            onClick={() => setOpen((value) => !value)}
            className="-me-1 flex size-6 shrink-0 items-center justify-center rounded-full text-ink-tertiary hover:bg-ink/[0.07] hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus pointer-coarse:size-9"
          >
            <ChevronDown size={16} aria-hidden="true" className={cn(open && "rotate-180")} />
          </button>
        )}
      </> : undefined} />
      <div data-approval-body="" className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
      <div className="px-4 py-1" aria-live="polite">
        {pending.message.card?.appAction && !outbound ? (
          <p dir="auto" className="flex items-start gap-2 break-words text-[15px] font-semibold leading-[22px] text-ink">
            <span className="mt-px flex shrink-0"><AppActionLogo card={pending.message.card} /></span>
            <span className="min-w-0">{line}</span>
          </p>
        ) : <p dir="auto" className="break-words text-[15px] font-semibold leading-[22px] text-ink">{line}</p>}
        {summary && <p dir="auto" className="break-words text-[14px] leading-5 text-ink-secondary">{summary}</p>}
      </div>
      {review && (
        <div className="px-4 pt-2">
          {pending.message.card?.purchase
            ? <PurchaseSummaryView purchase={pending.message.card.purchase} />
            : pending.message.card?.qboReview
              ? <QboReviewView review={pending.message.card.qboReview} />
            : pending.message.card?.checkReview
              ? <CheckReviewView review={pending.message.card.checkReview} requestId={pending.requestId} editable />
            : pending.message.card?.email ? <EmailReviewView email={pending.message.card.email} requestId={pending.requestId} editable />
            : pending.message.card?.messageReview && <MessageReviewView message={pending.message.card.messageReview} requestId={pending.requestId} editable />}
        </div>
      )}
      {(inline || heldNote || open) && (
        <div className="space-y-2 p-4">
          {inline && <AskDetail text={inline} mono={readsAsCode(pending.tool, inline)} label={t("approval.aria.reviewDetails")} />}
          {heldNote && (outbound ? (
            <p className="flex items-center gap-1.5 text-[13px] leading-[18px] text-warning">
              <Send size={13} aria-hidden="true" className="shrink-0" />
              <span title={heldNote}>{t("approval.compact.maySend")}</span>
            </p>
          ) : (
            <p className="flex items-start gap-1.5 text-[13px] leading-[18px] text-warning">
              <TriangleAlert size={13} aria-hidden="true" className="mt-0.5 shrink-0" />
              <span>{heldNote}</span>
            </p>
          ))}
          <div id={detailsId} hidden={!open} className="space-y-2">
            {hidden && (
              <pre tabIndex={0} aria-label={t("approval.aria.reviewDetails")}
                className="max-h-40 overflow-auto whitespace-pre-wrap break-words rounded-[12px] border border-transparent bg-(--card-code-fill) px-3 py-2 font-mono text-[13px] leading-[18px] text-ink">
                <RevealedText text={hidden} />
              </pre>
            )}
            {skill && <SkillRequestPreview request={skill} />}
            {more}
          </div>
        </div>
      )}
      </div>
      <div className={cn("flex flex-wrap items-center justify-end gap-2 px-4 pb-4", inline || heldNote || open ? "pt-0" : "pt-2.5")}>{actions}</div>
    </div>
  );
});

export function PendingApprovalActions({
  pending,
  threadId,
  bot,
  onCancelTurn,
  part,
  tag,
}: {
  pending: Pending;
  threadId: string;
  bot?: Bot;
  onCancelTurn: () => void;
  part?: "primary" | "more";
  /** Marks each answer for the surface that shows it, as data-<tag>-action. */
  tag?: string;
}) {
  const { dispatch } = useStore();
  const ownerOrAdmin = useOwnerOrAdmin();
  const isRoutineRequest = isRoutineApproval(pending);
  const isSkillRequest = isSkillApproval(pending);
  const isProfileRequest = isProfileApproval(pending);
  const titled = titledCard(pending.message.card);
  const durableRequest = isRoutineRequest || isSkillRequest || isProfileRequest || titled;
  const canRememberCommand = ownerOrAdmin === true && !durableRequest && !pending.allowKey && Boolean(pending.commandAllowlist);
  const reviewedSha256 = pending.message.card?.skillRequest
    ? reviewedSkillSha256(pending.message.card.skillRequest)
    : undefined;
  const purchase = pending.message.card?.purchase ?? pending.message.card?.outboundRequest?.purchase;
  const qbo = pending.message.card?.qboReview;
  const email = pending.message.card?.email;
  const message = pending.message.card?.messageReview;
  const check = pending.message.card?.checkReview;
  const decide = (behavior: "allow" | "deny", always = false, rememberCommand = false, edits?: EmailEdits | MessageEdits | CheckEdits) =>
    dispatch({
      type: "decideRequest",
      threadId,
      requestId: pending.requestId,
      behavior,
      message: behavior === "deny" ? "Denied by the user." : undefined,
      reviewedSha256: behavior === "allow" ? reviewedSha256 : undefined,
      alwaysAllow: always && bot && pending.allowKey ? { botId: bot.id, key: pending.allowKey } : undefined,
      always: always && !pending.allowKey && (pending.allowSession || pending.allowTask) ? true : undefined,
      rememberCommand: rememberCommand || undefined,
      edits,
    });

  // grok's permission answers: Allow once in ink, Always allow a quiet fill, Deny bare text, all 32px
  const allow = cardPrimary(CARD_BUTTON_MD);
  const marked = (action: string) => (tag ? { [`data-${tag}-action`]: action } : {});
  const showPrimary = part !== "more";
  const showMore = part !== "primary";
  const always = (durableRequest && !(titled && pending.allowTask)) || purchase || qbo || email || message || check ? null
    : bot && pending.allowKey
      ? { name: t("approval.action.alwaysAllow"), hint: t("approval.action.stopAsking", { name: bot.name, key: pending.allowKey }), run: () => decide("allow", true) }
      : canRememberCommand && pending.commandAllowlist
        ? { name: t("approval.action.alwaysAllowCommand"), hint: t("approval.action.alwaysAllowCommandHint", { cwd: pending.commandAllowlist.cwd }), run: () => decide("allow", false, true) }
        : !pending.allowKey && pending.allowTask
          ? { name: t("approval.action.allowTask"), hint: t("approval.action.allowTaskHint"), run: () => decide("allow", true) }
        : !pending.allowKey && pending.allowSession
          ? { name: t("approval.action.alwaysAllowSession"), hint: t("approval.action.alwaysAllowSessionHint"), run: () => decide("allow", true) }
          : null;
  if ((purchase || qbo || email || message || check) && part !== "more") return <ReviewActions requestId={pending.requestId} purchase={Boolean(purchase)} qbo={Boolean(qbo)} email={email} message={message} check={check} marked={marked} decide={decide} />;
  const more = showMore && !durableRequest ? [
    <button key="cancel" type="button" onClick={onCancelTurn} className={cardTertiary(CARD_BUTTON_MD)}>
      {t("approval.action.cancelTurn")}
    </button>,
  ] : [];
  const primary = showPrimary ? [
    <button
      key="deny"
      {...marked("deny")}
      data-approval-deny=""
      type="button"
      onClick={() => decide("deny")}
      autoFocus={titled}
      className={cardTertiary(CARD_BUTTON_MD)}
    >
      {isRoutineRequest || isProfileRequest || titled ? t("approval.action.cancel") : t("approval.action.deny")}
    </button>,
    always && (
      <button
        key="always"
        type="button"
        onClick={always.run}
        aria-label={always.name}
        title={always.hint}
        className={cardSecondary(CARD_BUTTON_MD)}
      >
        {pending.allowTask && !pending.allowKey ? t("approval.action.allowTask") : t("approval.action.alwaysAllow")}
      </button>
    ),
    <button
      key="allow"
      {...marked("allow")}
      data-approval-allow=""
      type="button"
      onClick={() => decide("allow")}
      disabled={isSkillRequest && !reviewedSha256}
      className={allow.className}
      style={allow.style}
    >
      {titled ? pending.message.card?.options[0] : isSkillRequest
        ? pending.message.card?.skillRequest?.action === "update"
          ? t("approval.action.update")
          : t("approval.action.enable")
        : isRoutineRequest || isProfileRequest
          ? t("approval.action.confirm")
          : t("approval.action.allowOnce")}
    </button>,
  ].filter(Boolean) : [];
  if (part === "primary") return <>{primary}</>;
  if (part === "more") return more.length ? <div className="flex flex-wrap items-center gap-2">{more}</div> : null;
  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      {more}
      {primary}
    </div>
  );
}

/** A purchase's, QBO's, check's, email's or message's answers: Cancel / Don't send, Edit when applicable, and the go-ahead. */
function ReviewActions({ requestId, purchase, qbo, email, message, check, marked, decide }: {
  requestId: string;
  purchase: boolean;
  qbo?: boolean;
  email?: EmailReview;
  message?: MessageReview;
  check?: CheckReview;
  marked: (action: string) => Record<string, string>;
  decide: (behavior: "allow" | "deny", always?: boolean, rememberCommand?: boolean, edits?: EmailEdits | MessageEdits | CheckEdits) => void;
}) {
  const [draft, setDraft] = useEmailDraft(requestId);
  const [checkDraft, setCheckDraft] = useCheckDraft(requestId);
  const edits = check
    ? (checkDraft ? checkDraftEdits(checkDraft) : null)
    : draft ? email ? draftEdits(email, draft) : message ? messageDraftEdits(draft) : null : null;
  const editable = qbo || purchase ? false : check ? true : email ? !email.draft : Boolean(message && !message.fixed);
  const allow = cardPrimary(CARD_BUTTON_MD);
  return (
    <>
      <button type="button" {...marked("deny")} data-approval-deny="" onClick={() => { setDraft(null); setCheckDraft(null); decide("deny"); }} className={cardTertiary(CARD_BUTTON_MD)}>
        {purchase || qbo || check ? t("approval.action.cancel") : t("emailReview.dontSend")}
      </button>
      {editable && (
        <button
          type="button"
          aria-pressed={Boolean(check ? checkDraft : draft)}
          onClick={() => {
            if (check) setCheckDraft(checkDraft ? null : checkDraftOf(check));
            else setDraft(draft ? null : email ? draftOf(email) : messageDraftOf(message!));
          }}
          className={cardSecondary(CARD_BUTTON_MD)}
        >
          {(check ? checkDraft : draft) ? t("emailReview.undoEdits") : t("emailReview.edit")}
        </button>
      )}
      <button type="button" {...marked("allow")} data-approval-allow="" onClick={() => { decide("allow", false, false, edits ?? undefined); setDraft(null); setCheckDraft(null); }}
        disabled={Boolean((check ? checkDraft : draft) && !edits)} className={allow.className} style={allow.style}>
        {qbo ? "Post to QuickBooks" : purchase ? t("purchase.confirm") : check ? t("checkReview.approve") : message ? t(message.post ? "messageReview.post" : "messageReview.send") : t("emailReview.send")}
      </button>
    </>
  );
}
