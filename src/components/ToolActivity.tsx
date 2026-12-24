import type { Message } from "@/state/store";
import type { Place } from "@/lib/place";
import { callView } from "@/lib/tool-call-view";
import type { MessageAttachmentContext } from "./AttachmentPreview";
import { ToolCallRow } from "./advanced/ToolCallRow";

/** One tool step on its own row (advanced mode only); `source` is the stored message a clipped step loads the rest from. */
export function ToolActivity({ tool, place = null, live = false, source, onCancel }: { tool: NonNullable<Message["tool"]>; place?: Place | null; live?: boolean; source?: MessageAttachmentContext; onCancel?: () => void }) {
  return <ToolCallRow view={callView(tool, live)} place={place} source={source} clipped={tool.clipped} onCancel={live ? onCancel : undefined} />;
}
