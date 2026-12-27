/** Runs `step` on each display frame while it returns true, then on a slow timer (`polled`) until it does again or
 * `wake` is called. Nothing runs while the page is hidden; waking on its return is the caller's. An endless frame loop
 * keeps the web view drawing every frame, which on a phone is battery. */
export function idleFrameLoop(step: (polled: boolean) => boolean, pollMs: number): { wake: () => void; stop: () => void } {
  let frame = 0;
  let idle = 0;
  let stopped = false;
  const next = (more: boolean) => {
    if (stopped) return;
    if (more) frame = requestAnimationFrame(tick);
    else idle = window.setTimeout(poll, pollMs);
  };
  function tick() {
    frame = 0;
    if (!document.hidden) next(step(false));
  }
  function poll() {
    idle = 0;
    if (!document.hidden) next(step(true));
  }
  return {
    wake() {
      if (stopped || frame || document.hidden) return;
      window.clearTimeout(idle);
      idle = 0;
      frame = requestAnimationFrame(tick);
    },
    stop() {
      stopped = true;
      cancelAnimationFrame(frame);
      window.clearTimeout(idle);
    },
  };
}
