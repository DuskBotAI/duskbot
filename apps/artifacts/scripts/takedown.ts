// Takes an artifact down (or puts it back) through the running artifacts service, so its live connections close and
// the owner is emailed. Run on the service's machine with its env loaded:
//
//   node apps/artifacts/scripts/takedown.ts <artifact id> --reason "phishing page"
//   node apps/artifacts/scripts/takedown.ts <artifact id> --restore
import { request } from "node:http";
import { ARTIFACT_ID } from "../../../shared/artifacts.ts";

const args = process.argv.slice(2);
const id = args[0] ?? "";
const restore = args.includes("--restore");
const at = args.indexOf("--reason");
const reason = at >= 0 ? args.slice(at + 1).join(" ").trim() : "";
if (!ARTIFACT_ID.test(id) || (!restore && !reason)) {
  console.error("usage: takedown.ts <artifact id> --reason <why> | --restore");
  process.exit(2);
}
const secret = process.env.DUSK_ARTIFACTS_INTERNAL_SECRET;
const publicUrl = process.env.DUSK_ARTIFACTS_PUBLIC_URL;
if (!secret || !publicUrl) {
  console.error("Load the service's env first: DUSK_ARTIFACTS_INTERNAL_SECRET and DUSK_ARTIFACTS_PUBLIC_URL are needed.");
  process.exit(2);
}
const host = process.env.DUSK_ARTIFACTS_HOST ?? "127.0.0.1";
const port = Number(process.env.DUSK_ARTIFACTS_PORT ?? 5410);
const body = JSON.stringify(restore ? { restore: true } : { reason });

const answer = await new Promise<{ status: number; text: string }>((resolve, reject) => {
  const req = request({ host, port, method: "POST", path: `/v1/internal/artifacts/${id}/takedown`,
    headers: { host: new URL(publicUrl).host, authorization: `Bearer ${secret}`, "content-type": "application/json", "content-length": Buffer.byteLength(body) } }, res => {
    const chunks: Buffer[] = [];
    res.on("data", chunk => chunks.push(chunk));
    res.on("end", () => resolve({ status: res.statusCode ?? 0, text: Buffer.concat(chunks).toString("utf8") }));
  });
  req.on("error", reject);
  req.end(body);
}).catch((error: Error) => { console.error(`The artifacts service at ${host}:${port} did not answer (${error.message}).`); process.exit(1); });

if (answer.status !== 200) {
  let message = answer.text;
  try { message = (JSON.parse(answer.text) as { message?: string }).message ?? message; } catch { /* plain text */ }
  console.error(`Refused (${answer.status}): ${message}`);
  process.exit(1);
}
console.log(restore ? `${id} is back.` : `${id} was taken down.`);
