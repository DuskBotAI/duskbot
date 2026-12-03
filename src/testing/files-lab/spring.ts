// A per-frame spring that drives one number, near critical (the feel of stiffness 380, damping 34), and parks itself.
export const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export interface SpringHandle { stop: () => void }

export function spring(from: number, to: number, onFrame: (value: number) => void, onDone?: () => void, delayMs = 0): SpringHandle {
  let pos = from;
  let vel = 0;
  let last = 0;
  let frame = 0;
  let timer = 0;
  if (reducedMotion()) { onFrame(to); onDone?.(); return { stop: () => undefined }; }
  const step = (time: number) => {
    const dt = last ? Math.min(2.5, (time - last) / 16.67) : 1;
    last = time;
    vel += (to - pos) * 0.16 * dt;
    vel *= 0.72 ** dt;
    pos += vel * dt;
    const span = Math.max(1, Math.abs(to - from));
    if (Math.abs(to - pos) / span < 0.002 && Math.abs(vel) / span < 0.002) { onFrame(to); onDone?.(); return; }
    onFrame(pos);
    frame = requestAnimationFrame(step);
  };
  onFrame(from);
  const start = () => { frame = requestAnimationFrame(step); };
  if (delayMs > 0) timer = window.setTimeout(start, delayMs); else start();
  return { stop: () => { cancelAnimationFrame(frame); clearTimeout(timer); } };
}

/** A value that springs toward its target and can be retargeted mid-flight, carrying its speed. */
export function follower(onFrame: (value: number) => void) {
  let pos = Number.NaN;
  let vel = 0;
  let target = 0;
  let frame = 0;
  let last = 0;
  const step = (time: number) => {
    const dt = last ? Math.min(2.5, (time - last) / 16.67) : 1;
    last = time;
    vel += (target - pos) * 0.16 * dt;
    vel *= 0.72 ** dt;
    pos += vel * dt;
    if (Math.abs(target - pos) < 0.02 && Math.abs(vel) < 0.02) { pos = target; vel = 0; onFrame(pos); frame = 0; return; }
    onFrame(pos);
    frame = requestAnimationFrame(step);
  };
  return {
    set(next: number) {
      target = next;
      if (Number.isNaN(pos) || reducedMotion()) { pos = next; vel = 0; onFrame(pos); return; }
      if (!frame) { last = 0; frame = requestAnimationFrame(step); }
    },
    stop() { cancelAnimationFrame(frame); frame = 0; },
  };
}
