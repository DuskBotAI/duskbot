import { Capacitor } from "@capacitor/core";
import { SplashScreen } from "@capacitor/splash-screen";

const SAFETY_MS = 3000;

/** capacitor.config.ts keeps the native splash up (launchAutoHide off) until the app calls this after its first paint. */
export function hideSplash(): void {
  if (Capacitor.isNativePlatform()) void SplashScreen.hide().catch(() => {});
}

// imported first by main.tsx, so a later import that throws still cannot leave the splash up for good
if (Capacitor.isNativePlatform()) setTimeout(hideSplash, SAFETY_MS);
