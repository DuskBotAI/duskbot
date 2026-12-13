import { Capacitor } from "@capacitor/core";
import { SplashScreen } from "@capacitor/splash-screen";

const SAFETY_MS = 3000;

/** capacitor.config.ts keeps the native splash up (launchAutoHide off) until the app calls this after its first paint.
 * Settles once the native side has started the splash's fade. */
export function hideSplash(): Promise<void> {
  return Capacitor.isNativePlatform() ? SplashScreen.hide().catch(() => {}) : Promise.resolve();
}

// imported first by main.tsx, so a later import that throws still cannot leave the splash up for good
if (Capacitor.isNativePlatform()) setTimeout(() => void hideSplash(), SAFETY_MS);
