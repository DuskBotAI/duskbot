import { Globe, Link2, Lock, Users } from "lucide-react";

import type { ShareLevel } from "../lib/contract";

export const SHARE_LABEL: Record<ShareLevel, string> = { private: "Private", invited: "Shared", link: "Link", public: "Public" };
const ICON = { private: Lock, invited: Users, link: Link2, public: Globe } as const;

export function ShareBadge({ level }: { level: ShareLevel }) {
  const Icon = ICON[level];
  return (
    <span data-share-badge={level} className="inline-flex shrink-0 items-center gap-1 text-[12px] leading-4 text-ink-tertiary">
      <Icon size={12} aria-hidden="true" />{SHARE_LABEL[level]}
    </span>
  );
}
