// A scan worker for the runner's tests: "slow" spins for two seconds, "crash" exits the thread, anything else is scanned.
import { parentPort } from "node:worker_threads";
import { scanContent, type ScanInput } from "./rules.ts";

parentPort!.on("message", (message: { input: ScanInput }) => {
  if (message.input.text === "slow") { const until = Date.now() + 2_000; while (Date.now() < until) { /* spin */ } }
  if (message.input.text === "crash") process.exit(3);
  parentPort!.postMessage({ verdict: scanContent(message.input, null) });
});
