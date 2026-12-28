// Edit on a failed send is an idea from Threebot (MIT).
import { useState, type ReactNode } from "react";
import { CircleAlert, Pencil, RotateCcw, X } from "../icons";
import type { FailedComposerSend } from "@/lib/drafts";
import { t } from "@/lib/i18n";
import { errorWaitsForFix } from "@/state/chat-error";
import { useStore } from "@/state/store";
import { SheetAction, SheetRow } from "./ComposerSheetRow";
import type { LocaleKey } from "@/locales";

/** Reasons that only say to try again, which the Retry button says already. */
const JUST_RETRY: LocaleKey[] = ["error.plain.connection", "error.plain.timeout", "error.plain.busy", "error.plain.server", "error.plain.generic"];

export interface FailedSendActions {
  onRetry: (failed: FailedComposerSend) => void;
  onEdit: (failed: FailedComposerSend) => void;
  onDismiss: (failed: FailedComposerSend) => void;
}

/** The messages that did not send, as rows at the top of a phone's message box. */
export function ComposerFailedSends({ sends, ...actions }: FailedSendActions & { sends: FailedComposerSend[] }) {
  return (
    <div className="mb-1.5 max-h-36 shrink-0 divide-y divide-ink/10 overflow-y-auto border-b border-ink/10">
      {sends.map((failed) => <FailedSend key={failed.id} failed={failed} {...actions} />)}
    </div>
  );
}

/** One message that did not send, or with `all` the line that answers for every one of them. */
export function FailedSend({ failed, all, sheet, asleep, onRetry, onEdit, onDismiss, children }: FailedSendActions & {
  failed: FailedComposerSend; all?: FailedComposerSend[]; sheet?: boolean; asleep?: boolean; children?: ReactNode;
}) {
  const { state, dispatch } = useStore();
  const error = state.error && !errorWaitsForFix(state.error) ? state.error : undefined;
  const reason = state.errorSendId === failed.sendId ? error : undefined;
  // the app's error clears itself after a few seconds; the row keeps its reason, so the box does not change height
  const [why, setWhy] = useState(reason);
  if (reason && reason !== why) setWhy(reason);
  const tells = !all && why && !JUST_RETRY.some((key) => t(key) === why);
  const settling = (act: (failed: FailedComposerSend) => void) => () => {
    const settled = all ?? [failed];
    if (error && settled.some((send) => send.sendId === state.errorSendId)) dispatch({ type: "error", message: null });
    settled.forEach(act);
  };
  return (
    <div role="alert" data-failed-send="">
      <SheetRow sheet={sheet} asleep={asleep} icon={<CircleAlert size={16} strokeWidth={1.75} className="text-danger" />} detail={tells ? why : null}
        text={all ? t("composer.failed.count", { count: all.length }) : t("composer.failed.notSent", { text: failed.text.trim() || t("composer.failed.attachment") })}>
        {children}
        <SheetAction icon={RotateCcw} label={t(all ? "composer.failed.retryAll" : "chat.retry")} onClick={settling(onRetry)} />
        {!all && <SheetAction icon={Pencil} label={t("composer.failed.edit")} onClick={settling(onEdit)} data-failed-edit="" />}
        <SheetAction icon={X} label={t(all ? "composer.failed.dismissAll" : "chat.error.dismiss")} onClick={settling(onDismiss)} />
      </SheetRow>
    </div>
  );
}
