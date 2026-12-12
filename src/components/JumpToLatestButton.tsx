import { useEffect, useState, type CSSProperties } from "react";
import { cn } from "@/lib/cn";
import { t } from "@/lib/i18n";
import { PHONE_CHAT_MOTION } from "@/lib/phone-chat-motion";
import { phoneApp } from "@/lib/store-app";
import { Icon } from "./Icon";

/** True while `shown` has just gone false and the button is still on its way out: on the phone it leaves as it came. */
function useLeaving(shown: boolean): boolean {
  const [leaving, setLeaving] = useState(false);
  const [was, setWas] = useState(shown);
  if (was !== shown) {
    setWas(shown);
    setLeaving(!shown && phoneApp());
  }
  useEffect(() => {
    if (!leaving) return;
    const timer = setTimeout(() => setLeaving(false), PHONE_CHAT_MOTION.jump.outMs);
    return () => clearTimeout(timer);
  }, [leaving]);
  return leaving;
}

export function JumpToLatestButton({ shown, onClick, className, style }: { shown: boolean; onClick: () => void; className?: string; style?: CSSProperties }) {
  const leaving = useLeaving(shown);
  if (!shown && !leaving) return null;
  return (
    <div className="relative">
      <button
        onClick={onClick}
        type="button"
        aria-label={t("chat.jumpToLatestAria")}
        aria-hidden={leaving || undefined}
        tabIndex={leaving ? -1 : undefined}
        data-leaving={leaving ? "" : undefined}
        className={cn("chat-jump absolute left-1/2 z-10 flex size-8 -translate-x-1/2 items-center justify-center rounded-full bg-composer text-ink shadow-[0_1px_3px_rgb(28_28_28/0.12)] transition-colors duration-[120ms] ease-out hover:bg-[color-mix(in_srgb,var(--color-composer),var(--color-ink)_6%)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus", leaving && "pointer-events-none", className)}
        style={style}
      >
        <Icon name="arrow-down" size={16} />
      </button>
    </div>
  );
}
