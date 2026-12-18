import type { LocaleKey } from "@/locales";
import type { PlaceKind } from "./connection/connection-notice";
import type { PlaceCompat } from "./connection/phone-update";

/** The sentence under "Your chats didn't load", naming the place that didn't answer. */
export function loadFailedBody(kind: PlaceKind, offline: boolean): LocaleKey {
  return offline ? "mobile.home.loadFailedOffline" : kind === "cloud" ? "mobile.home.loadFailedBodyCloud" : "mobile.home.loadFailedBody";
}

/** What the home says when the chats didn't load: an app too old for its place is asked to update, a place too old for
 * the app says so and keeps trying, a place newer than this phone knows is asked to update the phone, anything else is
 * the plain failure with Try again. */
export function loadFailedCard(compat: PlaceCompat, kind: PlaceKind, offline: boolean): { title: LocaleKey; body: LocaleKey; action: "update" | "retry" } {
  if (compat === "phone_old") return { title: "mobile.home.updateTitle", body: kind === "cloud" ? "mobile.home.updateBodyCloud" : "mobile.home.updateBody", action: "update" };
  if (compat === "place_old") return { title: "mobile.home.placeOldTitle", body: kind === "cloud" ? "mobile.home.placeOldBodyCloud" : "mobile.home.placeOldBody", action: "retry" };
  if (compat === "place_new") return { title: "mobile.home.placeNewTitle", body: kind === "cloud" ? "mobile.home.placeNewBodyCloud" : "mobile.home.placeNewBody", action: "update" };
  return { title: "mobile.home.loadFailedTitle", body: loadFailedBody(kind, offline), action: "retry" };
}
