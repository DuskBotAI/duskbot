import type { ReactNode } from "react";

/** Android's chat title, beside the back arrow: one button for the face and the name. With more than one conversation
 * the one on screen is a second line; the settings it opens switch between them. */
export function AndroidChatTitle({ name, face, label, conversation, press }: {
  name: string;
  face: ReactNode;
  label: string;
  conversation: string | null;
  press: Pick<React.ComponentProps<"button">, "onPointerDown" | "onClick">;
}) {
  return (
    <button
      type="button"
      {...press}
      aria-label={conversation ? `${label}, ${conversation}` : label}
      className="mobile-press pointer-events-auto me-auto flex h-12 min-w-0 items-center gap-2 rounded-full pe-4 ps-2 text-start text-ink"
    >
      <span data-chat-face="" className="flex shrink-0">{face}</span>
      <span className="flex min-w-0 flex-col">
        <span dir="auto" className="truncate text-[17px] font-medium leading-5">{name}</span>
        {conversation && <span data-chathead-conversation="" dir="auto" className="truncate text-[13px] leading-4 text-ink-secondary">{conversation}</span>}
      </span>
    </button>
  );
}
