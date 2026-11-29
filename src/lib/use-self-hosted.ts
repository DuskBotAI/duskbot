import { useSyncExternalStore } from "react";
import type { EnvironmentDescriptor } from "./session";

export function isSelfHosted(environment: EnvironmentDescriptor | null): boolean {
  return environment?.capabilities.selfUpdate === "operator" && !environment.capabilities.cloudHome;
}

let known: boolean | null = null;
let looking = false;
let retry: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<() => void>();

function lookUp() {
  retry = null;
  if (known !== null || looking || !listeners.size) return;
  looking = true;
  void fetch("/.well-known/duskbot/environment")
    .then(async response => response.ok ? await response.json() as EnvironmentDescriptor : null)
    .then(environment => { if (environment) known = isSelfHosted(environment); })
    .catch(() => {})
    .finally(() => {
      looking = false;
      for (const listener of listeners) listener();
      if (known === null && listeners.size) retry = setTimeout(lookUp, 10_000);
    });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!retry) lookUp();
  return () => {
    listeners.delete(listener);
    if (!listeners.size && retry) { clearTimeout(retry); retry = null; }
  };
}

export function useSelfHosted(): boolean | null {
  return useSyncExternalStore(subscribe, () => known, () => null);
}
