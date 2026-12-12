/** When the page, lifted by the native side, finishes riding the keyboard (performance.now() ms). A glide started on the
 * page while that native move runs fights it frame by frame, the two drawn by different clocks, so glides wait for it. */
let endsAt = 0;

/** A keyboard move of `durationS` the system announced at `at` (epoch ms), which the native side lifts the page through. */
export function noteKeyboardRide(durationS: number, at?: number, now = performance.now(), epochNow = Date.now()): void {
  const lag = at ? Math.max(0, epochNow - at) : 0;
  endsAt = Math.max(endsAt, now + Math.max(0, durationS * 1000 - lag));
}

/** How long the native keyboard ride still runs, in ms. */
export function keyboardRideLeft(now = performance.now()): number {
  return Math.max(0, Math.round(endsAt - now));
}

/** Tests only. */
export function resetKeyboardRide(): void {
  endsAt = 0;
}
