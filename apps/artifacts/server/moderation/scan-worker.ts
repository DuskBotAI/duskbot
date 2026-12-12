import { parentPort } from "node:worker_threads";
import { scanContent, type ScanInput, type SpamContext } from "./rules.ts";

parentPort!.on("message", (message: { id: number; input: ScanInput; context: SpamContext | null }) => {
  try {
    parentPort!.postMessage({ id: message.id, verdict: scanContent(message.input, message.context) });
  } catch (error) {
    parentPort!.postMessage({ id: message.id, error: (error as Error).message ?? String(error) });
  }
});
