import type { ProviderId } from "./types";

export type OnboardingStep = "welcome" | "connect" | "bot" | "import" | "done";

export const STEPS: { id: OnboardingStep; label: string }[] = [
  { id: "welcome", label: "Welcome" },
  { id: "connect", label: "Connect an AI" },
  { id: "bot", label: "First bot" },
  { id: "import", label: "Bring your chats" },
  { id: "done", label: "Done" },
];

export interface OnboardingProgress {
  step: OnboardingStep;
  connected: { provider: ProviderId; model: string; baseUrl: string } | null;
  botId: string | null;
  templateId: string | null;
  imported: string | null;
}

const KEY = "silas.onboarding";

export function loadProgress(): OnboardingProgress | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as OnboardingProgress;
    return STEPS.some((s) => s.id === value.step) ? value : null;
  } catch {
    return null;
  }
}

export function saveProgress(progress: OnboardingProgress) {
  try {
    localStorage.setItem(KEY, JSON.stringify(progress));
  } catch {
    /* setup still works; it just cannot resume after a restart */
  }
}

export function clearProgress() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* nothing stored */
  }
}

/** Asks the next launch to show setup again, starting after the welcome step. */
export function restartOnboarding() {
  saveProgress({ step: "connect", connected: null, botId: null, templateId: null, imported: null });
  location.reload();
}
