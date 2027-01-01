import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, it } from "vitest";

const dirs: string[] = [];
afterEach(() => { for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true }); });

const sha = (text: string) => createHash("sha256").update(text).digest("hex");

/** a stand-in for gh: the source release is a folder, the downloads release a folder with a state file; UPLOADS caps how
 *  many files get through before the network drops */
const GH = `#!/usr/bin/env bash
set -eu
echo "$*" >> "$W/calls"
case "$1 $2" in
  "release view")
    if [[ "$*" == *source/repo* ]]; then [[ "$*" == *isDraft* ]] && echo false || echo abc; exit 0; fi
    [ -f "$W/state" ] || exit 1
    if [[ "$*" == *assets* ]]; then for f in "$W"/public/*; do [ -f "$f" ] && echo "sha256:$(shasum -a 256 "$f" | cut -c1-64) \${f##*/}"; done; fi; exit 0 ;;
  "release download") mkdir -p "$7"; cp "$W"/source/* "$7"/ ;;
  "release create") [[ "$*" == *--draft* ]] && echo draft > "$W/state" || echo public > "$W/state" ;;
  "release upload")
    n=$(ls "$W/public" | wc -l); [ "$n" -lt "\${UPLOADS:-99}" ] || { echo "HTTP 408" >&2; exit 1; }
    cp "\${@: -1}" "$W/public/" ;;
  "release edit") [[ "$*" == *--draft=false* ]] && echo public > "$W/state" ;;
  "repo view") echo PUBLIC ;;
  "api "*) echo abc ;;
  "run list") echo 1 ;;
esac
`;

function world() {
  const w = mkdtempSync(join(tmpdir(), "dusk-publish-test-"));
  dirs.push(w);
  for (const dir of ["bin", "source", "public", "site"]) mkdirSync(join(w, dir));
  const bin = (path: string, text: string) => { writeFileSync(path, text); chmodSync(path, 0o755); };
  bin(join(w, "bin", "gh"), GH);
  bin(join(w, "bin", "curl"), `#!/bin/sh\necho '"version": "1.2.3"'\n`);
  bin(join(w, "bin", "ssh"), "#!/bin/sh\ncat > /dev/null\n");
  bin(join(w, "site", "deploy.sh"), `#!/bin/sh\necho "deploy $(cat "$W/state")" >> "$W/calls"\n`);
  const names = ["DuskBot.dmg", "DuskBot-intel.dmg", "DuskBot-setup.exe", "DuskBot-amd64.deb", "DuskBot.AppImage", "DuskBot-windows.zip", "DuskBot.apk", "DuskBot-1.2.3-arm64.zip", "DuskBot-1.2.3-x64.zip", "duskbot.tgz", "duskbot-1.2.3.tgz"];
  for (const name of names) writeFileSync(join(w, "source", name), `file ${name}`);
  const sums = names.map(name => `${sha(`file ${name}`)}  ${name}\n`).join("");
  writeFileSync(join(w, "source", "SHA256SUMS"), sums);
  writeFileSync(join(w, "source", "latest.json"), JSON.stringify({ version: "1.2.3", sha256sums: sha(sums), signature: "s" }));
  const run = (uploads: number) => spawnSync("bash", [join(import.meta.dirname, "publish-downloads.sh"), "v1.2.3"], {
    encoding: "utf8",
    env: { ...process.env, PATH: `${join(w, "bin")}:${process.env.PATH}`, W: w, UPLOADS: String(uploads), SITE_DIR: join(w, "site"), DUSK_SOURCE_REPO: "source/repo", DUSK_DOWNLOADS_REPO: "public/repo", DUSK_MANIFEST_FROM_RELEASE: "1" },
  });
  return { w, run, state: () => readFileSync(join(w, "state"), "utf8").trim(), calls: () => readFileSync(join(w, "calls"), "utf8") };
}

// 2026-12-27: 0.2.50 went public before its files were up, so the download links were broken for half an hour
it.skipIf(process.platform === "win32")("keeps a cut-off release private, then sends only the rest and publishes it", () => {
  const t = world();
  expect(t.run(4).status).not.toBe(0);
  expect(t.state()).toBe("draft");
  expect(t.calls()).not.toContain("deploy");
  expect(existsSync(join(t.w, "site", "public"))).toBe(false);
  // several go at once, so a few more than the cap can slip through
  const sent = readdirSync(join(t.w, "public")).length;
  expect(sent).toBeLessThan(13);

  writeFileSync(join(t.w, "calls"), "");
  const second = t.run(99);
  expect(second.stderr).toBe("");
  expect(second.status).toBe(0);
  expect(t.calls().match(/release upload/g)).toHaveLength(13 - sent);
  expect(readdirSync(join(t.w, "public"))).toHaveLength(13);
  expect(t.state()).toBe("public");
  expect(t.calls()).toContain("deploy public");
});
