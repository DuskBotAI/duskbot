import { useEffect, useSyncExternalStore } from "react";

import { currentPanelHash } from "./panel";

export type ThemeChoice = "system" | "light" | "dark";
export type Theme = "light" | "dark";

const KEY = "dusk-artifacts-theme";
const listeners = new Set<() => void>();
const media = () => matchMedia("(prefers-color-scheme: dark)");

function read(): ThemeChoice {
  try {
    const v = localStorage.getItem(KEY);
    return v === "light" || v === "dark" ? v : "system";
  } catch { return "system"; }
}

let current = read();

export function setThemeChoice(choice: ThemeChoice) {
  try { localStorage.setItem(KEY, choice); } catch { /* storage refused: the choice lasts this page */ }
  current = choice;
  for (const fn of listeners) fn();
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  const m = media();
  m.addEventListener("change", fn);
  addEventListener("hashchange", fn);
  return () => { listeners.delete(fn); m.removeEventListener("change", fn); removeEventListener("hashchange", fn); };
}

export function useTheme(): { choice: ThemeChoice; theme: Theme } {
  const choice = useSyncExternalStore(subscribe, () => current);
  const dark = useSyncExternalStore(subscribe, () => media().matches);
  const pinned = useSyncExternalStore(subscribe, () => currentPanelHash().theme);
  const theme: Theme = pinned ?? (choice === "system" ? (dark ? "dark" : "light") : choice);
  useEffect(() => { document.documentElement.dataset.theme = theme; }, [theme]);
  return { choice, theme };
}
