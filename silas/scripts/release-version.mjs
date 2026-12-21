#!/usr/bin/env node
// next <tags...>: prints the version to release, given the silas-v* tags already used.
// stamp <version>: writes that version into Cargo.toml, app/package.json and tauri.conf.json.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const files = {
  cargo: join(root, "Cargo.toml"),
  pkg: join(root, "app", "package.json"),
  tauri: join(root, "app", "src-tauri", "tauri.conf.json"),
};
const SEMVER = /^(\d+)\.(\d+)\.(\d+)$/;

export function parse(version) {
  const match = SEMVER.exec(version.trim().replace(/^silas-v/, ""));
  return match ? match.slice(1).map(Number) : null;
}

const compare = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];

/** The source version if no release has used it or anything newer, else one patch past the newest. */
export function next(source, tags) {
  const floor = parse(source);
  if (!floor) throw new Error(`The source version ${source} is not x.y.z.`);
  const used = tags.map(parse).filter(Boolean).sort(compare);
  const newest = used.at(-1);
  if (!newest || compare(floor, newest) > 0) return floor.join(".");
  return [newest[0], newest[1], newest[2] + 1].join(".");
}

export function stamp(version) {
  if (!parse(version)) throw new Error(`${version} is not x.y.z.`);
  const cargo = readFileSync(files.cargo, "utf8");
  const stamped = cargo.replace(/(\[workspace\.package\][^[]*?\nversion = ")[^"]+(")/, `$1${version}$2`);
  if (stamped === cargo && !cargo.includes(`version = "${version}"`)) throw new Error("No workspace.package version in Cargo.toml.");
  writeFileSync(files.cargo, stamped);
  for (const file of [files.pkg, files.tauri]) {
    const json = JSON.parse(readFileSync(file, "utf8"));
    json.version = version;
    writeFileSync(file, `${JSON.stringify(json, null, 2)}\n`);
  }
}

export const sourceVersion = () => JSON.parse(readFileSync(files.tauri, "utf8")).version;

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [command, ...rest] = process.argv.slice(2);
  if (command === "next") console.log(next(sourceVersion(), rest));
  else if (command === "stamp" && rest.length === 1) stamp(rest[0]);
  else {
    console.error("usage: release-version.mjs next [tags...] | stamp <version>");
    process.exit(2);
  }
}
