import type { LocaleKey } from "@/locales";
import type { PlaceKind } from "./connection/connection-notice";

/** The sentence under "Your chats didn't load", naming the place that didn't answer. */
export function loadFailedBody(kind: PlaceKind, offline: boolean): LocaleKey {
  return offline ? "mobile.home.loadFailedOffline" : kind === "cloud" ? "mobile.home.loadFailedBodyCloud" : "mobile.home.loadFailedBody";
}
