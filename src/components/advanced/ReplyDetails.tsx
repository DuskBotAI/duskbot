import type { TurnDigest } from "../../../shared/digest";
import { t } from "@/lib/i18n";
import { formatDuration, formatTokens } from "@/lib/tool-call-view";
import { formatCost } from "@/lib/usage-trace";
import { hasFiniteCost } from "@/lib/usage";
import "./advanced.css";

/** Under a reply, as Settings > Advanced asks: the model that wrote it, what its turn used, and how long it took. */
export function ReplyDetails({ digest, model, usage, timing, modelLabel }: {
  digest: TurnDigest;
  model: boolean;
  usage: boolean;
  timing: boolean;
  modelLabel: (id: string) => string;
}) {
  const parts: string[] = [];
  if (model && digest.model) parts.push(modelLabel(digest.model));
  const used = digest.usage;
  if (usage && used && used.input + used.output > 0) parts.push(t("advanced.details.tokens", { tokens: formatTokens(used.input + used.output) }));
  if (usage && used && hasFiniteCost(used.costUsd)) parts.push(formatCost(used.costUsd));
  if (timing && typeof digest.firstReplyMs === "number" && digest.firstReplyMs > 0) parts.push(t("advanced.details.firstWords", { time: formatDuration(digest.firstReplyMs)! }));
  if (timing && digest.durationMs > 0) parts.push(t("advanced.details.total", { time: formatDuration(digest.durationMs)! }));
  if (!parts.length) return null;
  return (
    <p className="adv-reply-details" data-reply-details="">
      {parts.map((part, index) => <span key={index}>{part}</span>)}
    </p>
  );
}
