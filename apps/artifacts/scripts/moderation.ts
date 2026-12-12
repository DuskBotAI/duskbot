// The automatic check's admin commands, through the running artifacts service. Run on the service's machine with its
// env loaded (DUSK_ARTIFACTS_INTERNAL_SECRET, DUSK_ARTIFACTS_PUBLIC_URL):
//
//   node apps/artifacts/scripts/moderation.ts health                     the check's health; exits 1 when unhealthy
//   node apps/artifacts/scripts/moderation.ts flags [open|cleared|actioned]
//   node apps/artifacts/scripts/moderation.ts clear <flag id> [--note "why"]   false positive: undoes its hold
//   node apps/artifacts/scripts/moderation.ts hold <flag id>             hides the artifact (under_review) for this flag
//   node apps/artifacts/scripts/moderation.ts rescan <artifact id> [--force] [--hold]
//       --force scans unchanged content again; --hold lets this scan hold while auto-hold is off
//   node apps/artifacts/scripts/moderation.ts backfill                   queues every link or public artifact once
//
// From another machine (the health sweep), name the service instead: --url https://artifacts.dusk.bot (or
// DUSK_ARTIFACTS_SERVICE_URL); the internal secret still comes from the env, and nothing else is needed.
// Take an artifact down with takedown.ts.
import { request } from "node:http";

const argv = process.argv.slice(2);
const urlAt = argv.indexOf("--url");
const serviceUrl = urlAt >= 0 ? argv.splice(urlAt, 2)[1] : process.env.DUSK_ARTIFACTS_SERVICE_URL;
const [command = "", arg = "", ...rest] = argv;
const secret = process.env.DUSK_ARTIFACTS_INTERNAL_SECRET;
const publicUrl = process.env.DUSK_ARTIFACTS_PUBLIC_URL;
if (!secret || (!publicUrl && !serviceUrl)) {
  console.error("Load the service's env first: DUSK_ARTIFACTS_INTERNAL_SECRET and DUSK_ARTIFACTS_PUBLIC_URL (or --url) are needed.");
  process.exit(2);
}
if (serviceUrl && !/^https:\/\/[^/]+$|^http:\/\/(?:127\.0\.0\.1|localhost)(?::\d+)?$/.test(serviceUrl)) {
  console.error("--url is an https origin, like https://artifacts.dusk.bot.");
  process.exit(2);
}
const host = process.env.DUSK_ARTIFACTS_HOST ?? "127.0.0.1";
const port = Number(process.env.DUSK_ARTIFACTS_PORT ?? 5410);

async function call(method: string, path: string, body?: unknown): Promise<{ status: number; json: Record<string, unknown> }> {
  if (serviceUrl) {
    const res = await fetch(`${serviceUrl}${path}`, { method, redirect: "error", signal: AbortSignal.timeout(20_000),
      headers: { authorization: `Bearer ${secret}`, ...(body === undefined ? {} : { "content-type": "application/json" }) }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
    const text = await res.text();
    let json: Record<string, unknown> = {};
    try { json = JSON.parse(text) as Record<string, unknown>; } catch { json = { message: text.slice(0, 200) }; }
    return { status: res.status, json };
  }
  const data = body === undefined ? "" : JSON.stringify(body);
  return new Promise((resolve, reject) => {
    const req = request({ host, port, method, path, headers: { host: new URL(publicUrl!).host, authorization: `Bearer ${secret}`,
      ...(data ? { "content-type": "application/json", "content-length": Buffer.byteLength(data) } : {}) } }, res => {
      const chunks: Buffer[] = [];
      res.on("data", chunk => chunks.push(chunk));
      res.on("end", () => {
        const text = Buffer.concat(chunks).toString("utf8");
        let json: Record<string, unknown> = {};
        try { json = JSON.parse(text) as Record<string, unknown>; } catch { json = { message: text }; }
        resolve({ status: res.statusCode ?? 0, json });
      });
    });
    req.on("error", reject);
    req.end(data || undefined);
  });
}

async function must(method: string, path: string, body?: unknown) {
  const answer = await call(method, path, body).catch((error: Error) => { console.error(`The artifacts service at ${serviceUrl ?? `${host}:${port}`} did not answer (${error.message}).`); process.exit(1); });
  if (answer.status !== 200) { console.error(`Refused (${answer.status}): ${String(answer.json.message ?? "")}`); process.exit(1); }
  return answer.json;
}

if (command === "health") {
  const health = await must("GET", "/v1/internal/moderation/health");
  console.log(JSON.stringify(health, null, 2));
  process.exit(health.ok ? 0 : 1);
} else if (command === "flags") {
  const status = arg || "open";
  const { flags } = await must("GET", `/v1/internal/moderation/flags?status=${encodeURIComponent(status)}&limit=200`) as { flags: Array<Record<string, unknown>> };
  if (!flags.length) console.log(`No ${status} flags.`);
  for (const flag of flags) {
    const findings = flag.findings as Array<{ rule: string; excerpt?: string }>;
    console.log(`${flag.id}  ${String(flag.severity).toUpperCase()} ${flag.action}${flag.held ? " (held)" : ""}  ${flag.artifactId} "${flag.title}" ${flag.shareLevel}/${flag.state}  ${new Date(flag.createdAt as number).toISOString()}`);
    for (const item of findings) console.log(`    ${item.rule}${item.excerpt ? `: ${item.excerpt}` : ""}`);
    console.log(`    ${flag.url}`);
  }
} else if (command === "clear" && /^flag_[A-Za-z0-9_-]{8,40}$/.test(arg)) {
  const at = rest.indexOf("--note");
  const note = at >= 0 ? rest.slice(at + 1).join(" ").trim() : undefined;
  const result = await must("POST", `/v1/internal/moderation/flags/${arg}/clear`, note ? { note } : {});
  console.log(result.released ? `${arg} cleared; the artifact is visible again.` : `${arg} cleared.`);
} else if (command === "hold" && /^flag_[A-Za-z0-9_-]{8,40}$/.test(arg)) {
  const result = await must("POST", `/v1/internal/moderation/flags/${arg}/hold`, {});
  console.log(result.held ? `${arg}: the artifact is now under review; non-members see the notice. Undo with: moderation.ts clear ${arg}` : `${arg}: not held.`);
} else if (command === "rescan" && /^a[a-z0-9]{21}$/.test(arg)) {
  await must("POST", `/v1/internal/moderation/artifacts/${arg}/rescan`, { force: rest.includes("--force"), hold: rest.includes("--hold") });
  console.log(`${arg} is queued for a scan.`);
} else if (command === "backfill") {
  let after = "", total = 0;
  for (;;) {
    const page = await must("POST", "/v1/internal/moderation/backfill", { after, limit: 500 }) as { queued: number; next: string | null };
    total += page.queued;
    if (!page.next) break;
    after = page.next;
  }
  console.log(`Queued ${total} shared artifacts. The scanner works through them a few at a time; watch "health" for the queue.`);
} else {
  console.error("usage: moderation.ts health | flags [open|cleared|actioned] | clear <flag id> [--note why] | hold <flag id> | rescan <artifact id> [--force] [--hold] | backfill");
  process.exit(2);
}
