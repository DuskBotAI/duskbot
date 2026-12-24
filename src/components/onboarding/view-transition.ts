import { flushSync } from "react-dom";
import { reducedMotion } from "@/lib/onboarding";
import { quietViewTransition } from "@/lib/view-transition";

export function withViewTransition(update: () => void): ViewTransition | null {
  if (reducedMotion() || typeof document.startViewTransition !== "function") {
    update();
    return null;
  }
  return quietViewTransition(document.startViewTransition(() => {
    flushSync(update);
  }));
}
