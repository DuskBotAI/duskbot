import { api } from "@/state/api";

const MIN_GAP_MS = 30_000;
let last = -Infinity;

/** Asks the server to read model lists over a minute old again; a change comes back as a config event. Background, so it
 * never wakes a sleeping dusk cloud, and at most once per 30 seconds. */
export function nudgeModelLists(now = Date.now(), send: typeof api = api): void {
  if (now - last < MIN_GAP_MS) return;
  last = now;
  void send("/api/instances/refresh-models", { method: "POST", body: "{}", background: true }).catch(() => {});
}

if (typeof window !== "undefined" && typeof window.addEventListener === "function") window.addEventListener("online", () => nudgeModelLists());
