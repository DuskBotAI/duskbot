import type { ReactNode } from "react";

import { DuskMark } from "./ui";
import { PanelCorner } from "./ViewerBar";

/** A whole page with one message: missing, removed, under review, signed out. */
export function Notice({ title, body, action }: { title: string; body: ReactNode; action?: ReactNode }) {
  return (
    <main className="flex min-h-[100dvh] flex-col items-center justify-center px-6 pb-[12vh] text-center">
      <PanelCorner />
      <DuskMark size={36} />
      <h1 className="mt-6 max-w-[420px] text-[22px] font-medium leading-7 tracking-[-0.015em]">{title}</h1>
      <p className="mt-2 max-w-[400px] text-[14.5px] leading-[22px] text-ink-secondary">{body}</p>
      {action && <div className="mt-6 flex items-center gap-2">{action}</div>}
    </main>
  );
}
