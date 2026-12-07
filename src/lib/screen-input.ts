/** How much larger the screen is drawn than its own layout box, on each axis. A CSS transform on a parent leaves the
 * canvas's `clientWidth` at its layout size while `getBoundingClientRect()` reports the drawn one; so does page zoom in
 * WebKit, where the layout box does not change and the rect does. */
export function drawnScale(canvas: HTMLCanvasElement): { x: number; y: number } {
  const box = canvas.getBoundingClientRect();
  return {
    x: canvas.clientWidth && box.width ? box.width / canvas.clientWidth : 1,
    y: canvas.clientHeight && box.height ? box.height / canvas.clientHeight : 1,
  };
}

/** `client` on the drawn box, moved into the canvas's own box: the space noVNC divides by the scale it measured. */
export function intoScreen(client: number, start: number, scale: number): number {
  return start + (client - start) / scale;
}

const listening = new WeakSet<HTMLElement>();

/** noVNC 1.7 converts a tap with `clientX - canvasRect.left` divided by the scale it measured at connect time, so a
 * screen drawn at another scale (an iPhone's page zoom, a transform on the frame) sends the guest a point short of
 * where the person aimed. This moves each event into the canvas's own box before noVNC's own listeners read it. */
export function alignScreenInput(host: HTMLElement): void {
  if (listening.has(host)) return;
  listening.add(host);
  const align = (event: Event) => {
    const canvas = host.querySelector("canvas");
    if (!canvas) return;
    const scale = drawnScale(canvas);
    if (Math.abs(scale.x - 1) < 0.001 && Math.abs(scale.y - 1) < 0.001) return;
    const box = canvas.getBoundingClientRect();
    const move = (at: { clientX: number; clientY: number }) => {
      Object.defineProperty(at, "clientX", { value: intoScreen(at.clientX, box.left, scale.x), configurable: true });
      Object.defineProperty(at, "clientY", { value: intoScreen(at.clientY, box.top, scale.y), configurable: true });
    };
    if ("changedTouches" in event) for (const touch of (event as TouchEvent).changedTouches) move(touch);
    else move(event as MouseEvent);
  };
  for (const type of ["touchstart", "touchmove", "touchend", "touchcancel", "mousedown", "mousemove", "mouseup", "wheel"]) {
    host.addEventListener(type, align, true);
  }
}
