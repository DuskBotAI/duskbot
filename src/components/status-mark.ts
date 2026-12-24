import type { MarkState } from "./mascot-engine";
import type { LiveStatus } from "@/state/turn-status";

/** What grok's status-line mark plays: the live step while the turn runs, its outcome once it ends. */
export function statusMarkFor({ busy, waitingOnYou, answering, live, failed }: { busy: boolean; waitingOnYou: boolean; answering: boolean; live: LiveStatus["activity"] | undefined; failed: boolean }): MarkState {
  if (waitingOnYou) return "blocked";
  if (answering || live === "reply") return "streaming";
  if (!busy) return failed ? "failed" : "finished";
  switch (live) {
    case "thinking": return "thinking";
    case "read": case "fetch": return "reading";
    case "command": return "running";
    case "write": case "edit": return "coding";
    case "search": case "web": return "searching";
    default: return "working";
  }
}
