import { createRoot, type Root } from "react-dom/client";
import { BellOff, Copy, Pencil, Pin, PinOff, RefreshCw, ShieldAlert, Square, Trash2, Volume2 } from "../icons";
import { aiReportHandler } from "@/lib/ai-report";
import type { CopyResult } from "@/lib/copy-text";
import { t } from "@/lib/i18n";
import { copyMessage } from "@/lib/message-copy";
import type { ConfigStatus, Group, Message, useStore } from "@/state/store";
import { ACTION_ICON, type MessageMenuItem } from "@/components/MessageActions";
import { useSpeakAction } from "@/components/SpeakButton";
import { PlatformContext, type MobilePlatform } from "@/mobile/platform";
import { askConfirm } from "./ConfirmDialog";
import { Toast } from "./ui/Toast";

export type PinAction = { pinned: boolean; onToggle: () => void; hint?: string };

let toastRoot: Root | null = null;
let toastKey = 0;

/** Says how a copy ended once its menu is gone. One line at a time, in its own root so it outlives the message. */
export function showCopyToast(result: CopyResult, platform: MobilePlatform | null = null): void {
  if (result === "empty") return;
  const failed = result === "failed";
  const root = (toastRoot ??= createRoot(document.createElement("div")));
  root.render(
    <PlatformContext value={platform}>
      <Toast key={++toastKey} text={t(failed ? "common.copyFailed" : "mobile.viewer.copied")} tone={failed ? "error" : "done"} onDone={() => root.render(null)} />
    </PlatformContext>,
  );
}

/** A message keeps its Copy in its "…" menu, after the reaction and Reply buttons. */
export function copyItem(text: string): MessageMenuItem[] {
  return text.trim() ? [{ key: "copy", icon: <Copy {...ACTION_ICON} />, label: t("chat.copyMessage"), onSelect: () => { void copyMessage(text, showCopyToast); } }] : [];
}

export function roomPin(group: Group, message: Message, dispatch: ReturnType<typeof useStore>["dispatch"]): PinAction | undefined {
  if (window.duskDesktop?.remoteClient?.active) return undefined;
  const pinned = group.pinnedMessageId === message.id;
  return {
    pinned,
    hint: t("room.pinHintChat"),
    onToggle: () => dispatch({ type: "patchGroup", groupId: group.id, patch: { pinnedMessageId: pinned ? "" : message.id } }),
  };
}

function pinItem(pin: PinAction | undefined): MessageMenuItem[] {
  if (!pin) return [];
  return [{
    key: "pin",
    icon: pin.pinned ? <PinOff {...ACTION_ICON} /> : <Pin {...ACTION_ICON} />,
    label: pin.pinned ? t("chat.unpinMessage") : t("chat.pinMessage"),
    title: pin.pinned ? t("chat.unpinHint") : pin.hint ?? t("chat.pinHintChat"),
    onSelect: pin.onToggle,
  }];
}

function truncateItem(onTruncate: (() => void) | undefined): MessageMenuItem[] {
  if (!onTruncate) return [];
  return [{
    key: "truncate",
    icon: <Trash2 {...ACTION_ICON} />,
    label: t("chat.deleteFromHere"),
    title: t("chat.deleteFromHereHint"),
    idleOnly: true,
    onSelect: () => {
      void askConfirm({
        title: t("chat.deleteFromHereConfirmTitle"),
        body: t("chat.deleteFromHereConfirmBody"),
        confirmLabel: t("common.delete"),
      }).then((ok) => { if (ok) onTruncate(); });
    },
  }];
}

export function useBotMessageMenu({
  text,
  botId,
  messageId,
  voiceId,
  tts,
  localVoice,
  canSpeak,
  onRegenerate,
  onTruncate,
  pin,
  onStopSending,
}: {
  text: string;
  botId?: string;
  messageId: string;
  voiceId?: string;
  tts: ConfigStatus["tts"];
  localVoice: boolean;
  canSpeak: boolean;
  onRegenerate?: () => void;
  onTruncate?: () => void;
  pin?: PinAction;
  /** A message an automation sent unasked: pause it and remember not to send these. */
  onStopSending?: () => void;
}): MessageMenuItem[] {
  const speak = useSpeakAction({ text, botId, messageId, voiceId, tts, localVoice });
  const items: MessageMenuItem[] = [];
  if (canSpeak && text) {
    items.push({
      key: "speak",
      icon: speak.mine ? <Square {...ACTION_ICON} /> : <Volume2 {...ACTION_ICON} />,
      label: speak.mine ? t("chat.speak.stop") : t("chat.speak.read"),
      title: speak.label,
      disabled: !speak.ready,
      note: speak.ready ? undefined : speak.label,
      onSelect: speak.toggle,
    });
  }
  if (onRegenerate) items.push({ key: "regenerate", icon: <RefreshCw {...ACTION_ICON} />, label: t("chat.regenerate"), onSelect: onRegenerate });
  items.push(...truncateItem(onTruncate));
  items.push(...pinItem(pin));
  if (onStopSending) items.push({ key: "stop-sending", icon: <BellOff {...ACTION_ICON} />, label: t("chat.stopSending"), onSelect: onStopSending });
  const report = aiReportHandler();
  if (report && text) items.push({ key: "report", icon: <ShieldAlert {...ACTION_ICON} />, label: t("chat.reportReply"), onSelect: () => report({ messageId, text }) });
  return items;
}

export function userMessageMenu({ onEdit, onTruncate, pin }: { onEdit?: () => void; onTruncate?: () => void; pin?: PinAction }): MessageMenuItem[] {
  return [
    ...(onEdit ? [{ key: "edit", icon: <Pencil {...ACTION_ICON} />, label: t("chat.editMessage"), onSelect: onEdit, idleOnly: true }] : []),
    ...truncateItem(onTruncate),
    ...pinItem(pin),
  ];
}
