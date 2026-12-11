/** While a send's bubble and the list around it move, updates that would render the chat wait for the move to land,
 * then run in order in one batch: a render landing mid-move takes the frames the move needs. */
let until = 0;
const held: Array<() => void> = [];
let timer: ReturnType<typeof setTimeout> | null = null;

const now = () => globalThis.performance?.now() ?? Date.now();

function schedule(): void {
  if (timer !== null || held.length === 0) return;
  timer = setTimeout(flush, Math.max(0, until - now()));
}

function flush(): void {
  timer = null;
  if (now() < until) { schedule(); return; }
  runHeld();
}

/** Runs everything held now, in order: what follows (a fresh snapshot) must land after it. */
export function releaseSendHold(): void {
  if (timer !== null) clearTimeout(timer);
  timer = null;
  until = 0;
  runHeld();
}

function runHeld(): void {
  while (held.length > 0) {
    const run = held.shift()!;
    try { run(); } catch (error) { queueMicrotask(() => { throw error; }); }
  }
}

/** Holds what `afterSendMotion` is given for the next `ms`. */
export function holdUpdatesFor(ms: number): void {
  until = Math.max(until, now() + ms);
}

/** Runs `run` now, or once the send's move has landed, after everything held before it. */
export function afterSendMotion(run: () => void): void {
  if (held.length === 0 && now() >= until) { run(); return; }
  held.push(run);
  schedule();
}

/** Tests only. */
export function resetSendHold(): void {
  if (timer !== null) clearTimeout(timer);
  timer = null;
  until = 0;
  held.length = 0;
}
