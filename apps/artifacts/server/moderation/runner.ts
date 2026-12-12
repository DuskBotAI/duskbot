import { Worker } from "node:worker_threads";
import { scanContent, type ScanInput, type SpamContext, type Verdict } from "./rules.ts";

export type ScanRunner = { run(input: ScanInput, context: SpamContext | null): Promise<Verdict>; close(): Promise<void> };

export class ScanTimeout extends Error {}

/** In this process: tests and local runs. */
export function inlineRunner(): ScanRunner {
  return { run: async (input, context) => scanContent(input, context), async close() {} };
}

interface Slot { worker: Worker | null; busy: boolean }

/**
 * Scans in a small pool of worker threads, each with its own heap cap and one scan at a time, so a slow or huge
 * artifact can neither block the service's event loop, take its memory, nor hold up the other slots. A scan past
 * `timeoutMs` ends its thread and that slot starts a new one for its next scan.
 */
export function threadRunner(options: { timeoutMs?: number; heapMb?: number; size?: number; workerUrl?: URL } = {}): ScanRunner {
  const timeoutMs = options.timeoutMs ?? 15_000;
  const slots: Slot[] = Array.from({ length: Math.max(1, options.size ?? 2) }, () => ({ worker: null, busy: false }));
  const waiting: Array<() => void> = [];
  let closed = false;

  function start(): Worker {
    const worker = new Worker(options.workerUrl ?? new URL("./scan-worker.ts", import.meta.url), { resourceLimits: { maxOldGenerationSizeMb: options.heapMb ?? 256, maxYoungGenerationSizeMb: 32 } });
    worker.unref();
    return worker;
  }

  function onSlot(slot: Slot, input: ScanInput, context: SpamContext | null): Promise<Verdict> {
    const worker = slot.worker ??= start();
    return new Promise<Verdict>((resolve, reject) => {
      let settled = false;
      const finish = (error: Error | null, verdict?: Verdict) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        worker.off("message", onMessage);
        worker.off("error", onError);
        worker.off("exit", onExit);
        if (error) reject(error); else resolve(verdict!);
      };
      const drop = () => { if (slot.worker === worker) slot.worker = null; void worker.terminate(); };
      const onMessage = (message: { verdict?: Verdict; error?: string }) => finish(message.verdict ? null : new Error(`scan failed: ${message.error}`), message.verdict);
      const onError = (error: Error) => { drop(); finish(new Error(`scan thread crashed: ${error.message}`)); };
      const onExit = (code: number) => { if (slot.worker === worker) slot.worker = null; finish(new Error(`scan thread exited (${code})`)); };
      const timer = setTimeout(() => { drop(); finish(new ScanTimeout(`scan took over ${timeoutMs} ms`)); }, timeoutMs);
      worker.on("message", onMessage);
      worker.on("error", onError);
      worker.on("exit", onExit);
      worker.postMessage({ input, context });
    });
  }

  async function acquire(): Promise<Slot> {
    for (;;) {
      if (closed) throw new Error("the scan runner is closed");
      const free = slots.find(slot => !slot.busy);
      if (free) { free.busy = true; return free; }
      await new Promise<void>(resolve => waiting.push(resolve));
    }
  }

  return {
    async run(input, context) {
      const slot = await acquire();
      try { return await onSlot(slot, input, context); } finally { slot.busy = false; waiting.shift()?.(); }
    },
    async close() {
      closed = true;
      for (const resolve of waiting.splice(0)) resolve();
      await Promise.all(slots.map(slot => { const worker = slot.worker; slot.worker = null; return worker?.terminate(); }));
    },
  };
}
