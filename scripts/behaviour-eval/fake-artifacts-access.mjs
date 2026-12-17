// Loaded into the sandbox server with --import: hands the harness the desktop sign-in message the app's main process
// sends, pointing at the fake artifacts service (loopback only). Same module URL as server/index.ts imports, so the
// server sees this sign-in.
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const url = process.env.DUSK_EVAL_FAKE_ARTIFACTS ?? "", token = process.env.DUSK_EVAL_FAKE_ARTIFACTS_TOKEN ?? "", repo = process.env.DUSK_EVAL_REPO ?? "";
if (/^http:\/\/127\.0\.0\.1:\d+$/.test(url) && token && repo) {
  const access = await import(pathToFileURL(join(repo, "server", "artifacts", "access.ts")).href);
  access.applyIncludedArtifactsMessage({ type: "duskbot:included-artifacts", access: { url, token } });
}
