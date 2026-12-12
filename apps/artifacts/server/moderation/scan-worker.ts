import { parentPort } from "node:worker_threads";
import { scanContent, type ScanInput, type SpamContext } from "./rules.ts";

parentPort!.on("message", (message: { input: ScanInput; context: SpamContext | null }) => {
  try {
    parentPort!.postMessage({ verdict: scanContent(message.input, message.context) });
  } catch (error) {
    parentPort!.postMessage({ error: (error as Error).message ?? String(error) });
  }
});
