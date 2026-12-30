// whether the server this phone talks to needs a newer phone app (shared/server-api.ts phoneTooOld), and where to get one.
// a server older than the phone needs is never the person's job: a VPS or dusk cloud server updates itself.
import { useEffect, useState } from "react";
import { MIN_SERVER_API_LEVEL, phoneTooOld, serverAheadOfApp, serverApiLevel } from "../../../shared/server-api";
import type { MobilePlatform } from "../platform";

/** the App Store's numeric id for the iPhone app (apps/site/releases.json "ios") */
export const IOS_APP_STORE_ID: string | null = "6834725640";
/** the Android app is a signed APK on dusk.bot's download page, not on Google Play */
export const ANDROID_APP_URL = "https://dusk.bot/download#android";

export function storeUrl(kind: MobilePlatform["kind"], iosId: string | null = IOS_APP_STORE_ID): string {
  if (kind === "android") return ANDROID_APP_URL;
  if (kind === "ios" && iosId) return `https://apps.apple.com/app/id${iosId}`;
  return "https://dusk.bot/download";
}

const pageFetch: typeof fetch = (...args) => fetch(...args);

/** "phone_old": the place serves only newer phone apps. "place_old": it speaks an API older than this phone needs.
 * "place_new": it speaks an API newer than this phone knows, which this phone must not guess at.
 * A place that says nothing usable is "ok": it is tried as it is, never refused. */
export type PlaceCompat = "ok" | "phone_old" | "place_old" | "place_new";

export function placeCompat(descriptor: unknown): PlaceCompat {
  if (phoneTooOld(descriptor)) return "phone_old";
  const level = serverApiLevel(descriptor);
  if (level !== null && level < MIN_SERVER_API_LEVEL) return "place_old";
  return serverAheadOfApp(descriptor) ? "place_new" : "ok";
}

/** asked once per linked computer, through its transport; a server that does not answer is "ok" */
export function usePlaceCompat(connection: string | null, fetchImpl: typeof fetch = pageFetch): PlaceCompat {
  const [compat, setCompat] = useState<PlaceCompat>("ok");
  useEffect(() => {
    setCompat("ok");
    if (!connection) return;
    let active = true;
    void fetchImpl("/.well-known/duskbot/environment", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((descriptor) => { if (active) setCompat(placeCompat(descriptor)); }, () => {});
    return () => { active = false; };
  }, [connection, fetchImpl]);
  return compat;
}
