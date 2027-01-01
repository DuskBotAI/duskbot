// brings the site's release files up to the newest signed release before a landing or preview deploy: latest.json,
// that version's SHA256SUMS, update-policy.json and releases.json's version, date and sizes, and models.json, the model
// list every app reads. a release writes these into
// the checkout that published it, so a deploy from any other checkout would otherwise ship an older release and the
// apps would hear of no update. a file only ever moves forward, and only to one a pinned
// release key signed.
//   node scripts/site-release-files.ts apps/site        DUSK_RELEASE_SYNC=0 skips it (dusk.bot and GitHub both down)
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { PINNED_RELEASE_KEYS, parseReleaseKeys, verifyRelease, type ReleaseKey } from "../apps/cloud-service/src/release-signing.ts";
import { verifyPolicy } from "../apps/cloud-service/src/update-policy.ts";
import { skipped } from "../apps/dashboard/server/model-feed/overlay.ts";
import { parseDuskModels } from "../server/model-catalog/dusk-models.ts";

export const SOURCES = {
  site: "https://dusk.bot/releases",
  downloads: "https://github.com/DuskBotAI/duskbot-releases/releases",
  api: "https://api.github.com/repos/DuskBotAI/duskbot-releases/releases/tags",
};

interface Manifest { version: string; sha256sums: string; signature: string }
type Fetch = (url: string) => Promise<{ ok: boolean; status: number; text(): Promise<string> }>;
export interface SyncOptions { siteDir: string; fetchImpl?: Fetch; keys?: readonly ReleaseKey[]; sources?: typeof SOURCES; log?: (line: string) => void }

const sha = (text: string) => createHash("sha256").update(text).digest("hex");

export function compareVersions(a: string, b: string): number {
  const pa = a.split(".").map(Number), pb = b.split(".").map(Number);
  for (let i = 0; i < 3; i++) if (pa[i] !== pb[i]) return (pa[i] ?? 0) - (pb[i] ?? 0);
  return 0;
}

/** the manifest when a pinned key signed exactly this version and these sums, else null */
export function checkManifest(text: string | null, keys: readonly ReleaseKey[]): Manifest | null {
  if (!text) return null;
  try {
    const m = JSON.parse(text) as Partial<Manifest>;
    if (typeof m.version !== "string" || !/^\d+\.\d+\.\d+$/.test(m.version) || typeof m.sha256sums !== "string" || typeof m.signature !== "string") return null;
    const signed = verifyRelease(m.signature, { kind: "desktop", sha256: m.sha256sums }, keys);
    return signed.version === m.version ? m as Manifest : null;
  } catch { return null; }
}

function checkPolicy(text: string | null, keys: readonly ReleaseKey[]): number | null {
  if (!text) return null;
  try { return verifyPolicy(JSON.parse(text), keys).serial; } catch { return null; }
}

/** the model list as the apps read it, or null when they would not take it */
function checkModels(text: string | null) {
  if (!text) return null;
  try { return parseDuskModels(JSON.parse(text)); } catch { return null; }
}

const readOr = (file: string) => (existsSync(file) ? readFileSync(file, "utf8") : null);

/** returns what changed; throws, before it writes anything, when nothing says which release is the newest or a model would be lost */
export async function syncSiteRelease(o: SyncOptions): Promise<string[]> {
  const keys = o.keys ?? [...PINNED_RELEASE_KEYS, ...parseReleaseKeys(process.env.DUSK_RELEASE_PUBLIC_KEYS)];
  const src = o.sources ?? SOURCES, log = o.log ?? (line => console.log(line));
  const fetchImpl: Fetch = o.fetchImpl ?? (url => fetch(url, { cache: "no-store", redirect: "follow", signal: AbortSignal.timeout(20_000) }));
  const get = async (url: string) => { try { const r = await fetchImpl(url); return r.ok ? await r.text() : null; } catch { return null; } };
  const dir = join(o.siteDir, "public", "landing", "releases");
  const changed: string[] = [];

  const localText = readOr(join(dir, "latest.json"));
  const local = checkManifest(localText, keys);
  // ?base is the site's own model list: with the models the account service added since (docs/model-feed.md) it would not say
  // what an earlier deploy put there
  const [siteText, ghText, sitePolicyText, listText] = await Promise.all([get(`${src.site}/latest.json`), get(`${src.downloads}/latest/download/latest.json`), get(`${src.site}/update-policy.json`), get(`${src.site}/models.json?base`)]);
  const remote = [checkManifest(siteText, keys), checkManifest(ghText, keys)].filter((m): m is Manifest => m !== null);
  if (!remote.length) throw new Error("neither dusk.bot nor GitHub answered with a signed latest.json, so this deploy cannot tell whether the checkout's release is the newest; retry, or set DUSK_RELEASE_SYNC=0 to deploy the checkout's files as they are");

  const modelsFile = join(dir, "models.json"), hereText = readOr(modelsFile);
  const here = checkModels(hereText), there = checkModels(listText);
  if (!there) throw new Error("dusk.bot did not answer with its model list, so this deploy cannot tell whether it would take a model away from every app; retry, or set DUSK_RELEASE_SYNC=0 to deploy the checkout's files as they are");
  // a date in the future would outrank every later edit
  const ahead = (stamp: string) => Date.parse(stamp) > Date.now() + 86_400_000;
  if (here && ahead(here.updatedAt)) throw new Error(`this checkout's models.json is dated ${here.updatedAt}, in the future; set updatedAt to now in both copies`);
  const takeTheirs = !here || there.updatedAt > here.updatedAt && !ahead(there.updatedAt);
  if (!takeTheirs) {
    const said = skipped(hereText!);
    const lost = Object.entries(there.engines).flatMap(([engine, { models }]) => models.filter(row => !here.engines[engine]?.models.some(own => own.id === row.id && (own.add || !row.add))).map(row => `${engine}:${row.id}`)).filter(key => !said.has(key));
    if (lost.length) throw new Error(`this checkout's models.json is newer than the site's but lacks ${lost.join(", ")} or its "add", so every app would lose it; add the row back, or name it in "feed": {"skip": [...]} to take it away on purpose`);
  }

  if (takeTheirs && here) {
    const only = Object.entries(here.engines).flatMap(([engine, { models }]) => models.filter(row => !there.engines[engine]?.models.some(own => own.id === row.id)).map(row => `${engine}:${row.id}`));
    if (only.length) log(`warning: this checkout's models.json has ${only.join(", ")}, but the site's list is newer and is kept; set updatedAt to now in both copies to ship it`);
  }

  let best = local;
  for (const m of remote) if (!best || compareVersions(m.version, best.version) > 0) best = m;
  if (best && best !== local) {
    writeFileSync(join(dir, "latest.json"), `${JSON.stringify(best, null, 2)}\n`);
    changed.push(`latest.json ${local?.version ?? "(none)"} -> ${best.version}`);
  }

  if (best) {
    const sumsFile = join(dir, best.version, "SHA256SUMS");
    if (readOr(sumsFile) === null || sha(readOr(sumsFile)!) !== best.sha256sums) {
      let sums: string | null = null;
      for (const url of [`${src.site}/${best.version}/SHA256SUMS`, `${src.downloads}/download/v${best.version}/SHA256SUMS`]) {
        const text = await get(url);
        if (text !== null && sha(text) === best.sha256sums) { sums = text; break; }
      }
      if (sums === null) throw new Error(`no SHA256SUMS for ${best.version} matches its signed latest.json, so the apps could not check that update`);
      mkdirSync(join(dir, best.version), { recursive: true });
      writeFileSync(sumsFile, sums);
      changed.push(`${best.version}/SHA256SUMS`);
    }
    const relFile = join(o.siteDir, "releases.json");
    const rel = JSON.parse(readFileSync(relFile, "utf8")) as { version?: string; date?: string; files: Record<string, string>; sizes?: Record<string, number> };
    if (rel.version !== best.version) {
      const info = await get(`${src.api}/v${best.version}`);
      const release = info ? JSON.parse(info) as { published_at?: string; assets?: { name: string; size: number }[] } : null;
      const was = rel.version;
      rel.version = best.version;
      if (release?.published_at) rel.date = release.published_at.slice(0, 10);
      if (release?.assets) {
        const size = new Map(release.assets.map(a => [a.name, a.size]));
        rel.sizes = Object.fromEntries(Object.keys(rel.files).map(key => [key, size.get(rel.files[key]!.split("/").pop()!) ?? rel.sizes?.[key]]).filter(([, n]) => typeof n === "number"));
      } else log(`warning: GitHub did not describe v${best.version}; the download page keeps the old sizes and date`);
      writeFileSync(relFile, `${JSON.stringify(rel, null, 2)}\n`);
      changed.push(`releases.json ${was} -> ${best.version}`);
    }
  }

  const policyFile = join(dir, "update-policy.json");
  const localSerial = checkPolicy(readOr(policyFile), keys), liveSerial = checkPolicy(sitePolicyText, keys);
  if (liveSerial !== null && (localSerial === null || liveSerial > localSerial)) {
    writeFileSync(policyFile, sitePolicyText!.endsWith("\n") ? sitePolicyText! : `${sitePolicyText}\n`);
    changed.push(`update-policy.json serial ${localSerial ?? "(none)"} -> ${liveSerial}`);
  }

  if (takeTheirs) {
    writeFileSync(modelsFile, listText!.endsWith("\n") ? listText! : `${listText}\n`);
    changed.push(`models.json ${here?.updatedAt ?? "(none)"} -> ${there.updatedAt}`);
  }
  return changed;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const siteDir = process.argv[2];
  if (!siteDir) { console.error("usage: site-release-files.ts <apps/site dir>"); process.exit(2); }
  if (process.env.DUSK_RELEASE_SYNC === "0") { console.log("release files: DUSK_RELEASE_SYNC=0, deploying the checkout's files as they are"); process.exit(0); }
  try {
    const changed = await syncSiteRelease({ siteDir });
    console.log(changed.length ? `release files brought up to the newest release: ${changed.join(", ")}` : "release files: the checkout already has the newest release");
  } catch (error) {
    console.error(`error: ${(error as Error).message}`);
    process.exit(1);
  }
}
