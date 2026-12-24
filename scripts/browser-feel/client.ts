// The panel's own stream client, frame painter and control rules in a page, timed: bench.ts bundles this and drives it.
import { createBrowserControl, streamTransport } from "../../src/lib/browser-control";
import { createPreviewFramePainter, createPreviewStreamClient, type PreviewStreamControl, type PreviewStreamInput } from "../../src/lib/browser-stream-client";

interface Feel {
  frames: number[];
  painted: number[];
  messages: Array<{ at: number; message: Record<string, unknown> }>;
  control: PreviewStreamControl | null;
  encoding: "jpeg" | "h264";
  send(input: PreviewStreamInput): boolean;
  /** ms from `inputs` sent to the first frame painted after them, or -1 when none within `waitMs` */
  act(inputs: PreviewStreamInput[], waitMs?: number): Promise<number>;
  /** The same through the panel's control rules, as a press on the page goes: the first one takes the browser. */
  interact(inputs: PreviewStreamInput[], waitMs?: number): Promise<number>;
  handBack(): void;
}

const canvas = document.createElement("canvas");
canvas.style.cssText = "display:block;width:1280px;height:800px;object-fit:contain";
document.body.style.margin = "0";
document.body.append(canvas);
const wsBase = new URLSearchParams(location.search).get("ws")!;
let onPaint: (() => void) | null = null;
const listeners = new Set<(control: PreviewStreamControl | null) => void>();
const timed = (run: () => void, waitMs: number) => new Promise<number>((resolve) => {
  const at = performance.now();
  const timer = setTimeout(() => { onPaint = null; resolve(-1); }, waitMs);
  onPaint = () => { clearTimeout(timer); onPaint = null; resolve(performance.now() - at); };
  run();
});
const feel: Feel = {
  frames: [],
  painted: [],
  messages: [],
  control: null,
  encoding: "jpeg",
  send: (input) => client.send(input),
  act: (inputs, waitMs = 1_500) => timed(() => { for (const input of inputs) client.send(input); }, waitMs),
  interact: (inputs, waitMs = 1_500) => timed(() => { for (const input of inputs) control.interact(input); }, waitMs),
  handBack: () => control.handBack(),
};
const painter = createPreviewFramePainter(canvas, () => {
  feel.painted.push(performance.now());
  onPaint?.();
});
const client = createPreviewStreamClient(
  {
    access: { httpBase: wsBase.replace(/^ws/, "http"), wsBase, query: {}, credentials: false },
    maxWidth: 2560, maxHeight: 1600, width: 1280, height: 800,
  },
  {
    onFrame: (frame) => { feel.encoding = frame instanceof ArrayBuffer ? "jpeg" : "h264"; feel.frames.push(performance.now()); painter.paint(frame); },
    onViewport: () => undefined,
    onControl: (next) => { feel.control = next; for (const listener of listeners) listener(next); control.observe(); },
    onMessage: (message) => { feel.messages.push({ at: performance.now(), message: { ...message } }); },
    onConnectedChange: () => undefined,
    onUnauthorized: () => undefined,
  },
);
const control = createBrowserControl({
  transport: streamTransport(client, {
    current: () => feel.control,
    watch: (listener) => { listeners.add(listener); return () => { listeners.delete(listener); }; },
  }, "held elsewhere"),
  owned: () => feel.control?.controller === "you",
  mine: () => feel.control?.owned === true,
  onTakeStatus: () => undefined,
  onError: () => undefined,
  onHalted: () => undefined,
});
// the bench holds the browser between its presses; handBack() lets go at once
control.keep(true);
(window as unknown as { feel: Feel }).feel = feel;
