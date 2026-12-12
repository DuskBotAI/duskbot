import { Worker } from "node:worker_threads";
import { scanContent, type ScanInput, type SpamContext, type Verdict } from "./rules.ts";

export type ScanRunner = { run(input: ScanInput, context: SpamContext | null): Promise<Verdict>; close(): Promise<void> };

export class ScanTimeout extends Error {}

/** In this process: tests and local runs. */
export function inlineRunner(): ScanRunner {
  return { run: async (input, context) => scanContent(input, context), async close() {} };
}

/**
 * Scans in a worker thread with its own heap cap, one at a time, so a slow or huge artifact can neither block the
 * service's event loop nor take its memory; a scan past `timeoutMs` ends the thread and the next scan starts a new one.
 */
export function threadRunner(options: { timeoutMs?: number; heapMb?: number } = {}): ScanRunner {
  const timeoutMs = options.timeoutMs ?? 15_000;
  let worker: Worker | null = null;
  let seq = 0;
  let chain: Promise<unknown> = Promise.resolve();
  const pending = new Map<number, { resolve: (verdict: Verdict) => void; reject: (error: Error) => void }>();
  function start(): Worker {
    const next = new Worker(new URL("./scan-worker.ts", import.meta.url), { resourceLimits: { maxOldGenerationSizeMb: options.heapMb ?? 256, maxYoungGenerationSizeMb: 32 } });
    next.unref();
    next.on("message", (message: { id: number; verdict?: Verdict; error?: string }) => {
      const waiting = pending.get(message.id);
      pending.delete(message.id);
      if (!waiting) return;
      if (message.verdict) waiting.resolve(message.verdict); else waiting.reject(new Error(`scan failed: ${message.error}`));
    });
    const lost = (error: Error) => {
      if (worker === next) worker = null;
      for (const [id, waiting] of pending) { pending.delete(id); waiting.reject(error); }
    };
    next.on("error", (error: Error) => lost(new Error(`scan thread crashed: ${error.message}`)));
    next.on("exit", code => lost(new Error(`scan thread exited (${code})`)));
    return next;
  }
  function once(input: ScanInput, context: SpamContext | null): Promise<Verdict> {
    worker ??= start();
    const current = worker, id = ++seq;
    return new Promise<Verdict>((resolve, reject) => {
      const timer = setTimeout(() => {
        pending.delete(id);
        if (worker === current) worker = null;
        void current.terminate();
        reject(new ScanTimeout(`scan took over ${timeoutMs} ms`));
      }, timeoutMs);
      pending.set(id, { resolve: verdict => { clearTimeout(timer); resolve(verdict); }, reject: error => { clearTimeout(timer); reject(error); } });
      current.postMessage({ id, input, context });
    });
  }
  return {
    run(input, context) {
      const next = chain.then(() => once(input, context), () => once(input, context));
      chain = next.catch(() => {});
      return next;
    },
    async close() { const current = worker; worker = null; await current?.terminate(); },
  };
}
