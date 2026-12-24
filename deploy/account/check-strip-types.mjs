// Refuses a deploy whose account service would not start: Node runs its TypeScript with type stripping only, which
// refuses parameter properties, enums and namespaces at load, so one such line crash-loops the service. Checks every
// file the service runs, without running any of it.
//
//   node deploy/account/check-strip-types.mjs [folder]...
import { readdirSync, readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
export const SERVICE_FOLDERS = ["apps/dashboard/server", "apps/cloud-service/src", "shared"];

function* typescript(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name.startsWith(".")) continue;
    const file = join(dir, entry.name);
    if (entry.isDirectory()) yield* typescript(file);
    else if (/\.m?ts$/.test(entry.name) && !/\.d\.m?ts$|\.test\.ts$/.test(entry.name)) yield file;
  }
}

/** the files that strip-only mode refuses, with node's reason */
export function refused(folders, root = ROOT) {
  const out = [];
  for (const folder of folders) for (const file of typescript(resolve(root, folder))) {
    try { stripTypeScriptTypes(readFileSync(file, "utf8")); }
    catch (error) { out.push({ file: relative(root, file), reason: String(error?.message ?? error).split("\n")[0] }); }
  }
  return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const bad = refused(process.argv.length > 2 ? process.argv.slice(2) : SERVICE_FOLDERS);
  for (const { file, reason } of bad) console.error(`${file}: ${reason}`);
  if (bad.length) { console.error("refusing to deploy: node would not load these files (type stripping only)."); process.exit(1); }
  console.log("strip types: every account service file loads");
}
