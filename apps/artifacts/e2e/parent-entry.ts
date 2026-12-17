// The attack suite's stand-in for the artifacts shell: mounts an attack page through the real bridge host, once per
// vector when its first line is `<!-- vectors: a b -->`. Every download and link ask is recorded and refused, as if
// the person never clicked.
import { mountArtifactFrame, type ArtifactFrame } from "../web/src/lib/bridge-host.ts";
import { frameUser } from "../web/src/lib/frame-user.ts";
import type { ShimNote } from "../../../shared/artifacts-bridge.ts";

interface E2eState {
  notes: Array<{ frame: number; note: ShimNote }>;
  asks: Array<{ kind: string; detail: unknown }>;
  frames: ArtifactFrame[];
  ready: boolean;
}

const state: E2eState = { notes: [], asks: [], frames: [], ready: false };
(window as unknown as { __e2e: E2eState }).__e2e = state;

const params = new URLSearchParams(location.search);
const attack = params.get("attack") ?? "";
const mode = params.get("mode") === "site" ? "site" : "opaque";
const usercontent = { mode, origin: `${location.protocol}//usercontent.localhost:${location.port}` } as const;

const mount = (index: number, source: string) => {
  const container = document.createElement("div");
  container.style.cssText = "width:480px;height:320px;display:inline-block";
  document.body.append(container);
  return mountArtifactFrame({
    container,
    usercontent,
    load: { format: "html", source, title: `attack ${attack}`, theme: "light", caps: ["downloads", "links", "user"], user: frameUser({ id: "u_e2e_pseudonym", role: "viewer" }) },
    onNote: (note) => state.notes.push({ frame: index, note }),
    confirmDownload: async (ask) => { state.asks.push({ kind: "download", detail: ask }); return false; },
    confirmLink: async (url) => { state.asks.push({ kind: "link", detail: url }); return false; },
    notice: (notice) => state.asks.push({ kind: "notice", detail: notice }),
  });
};

const source = await fetch(`/attack/${encodeURIComponent(attack)}`).then((response) => response.text());
const vectors = /^<!-- vectors: ([\w ]+) -->/.exec(source)?.[1]?.trim().split(/\s+/);
if (vectors) vectors.forEach((vector, index) => state.frames.push(mount(index, source.replaceAll("__VECTOR__", vector))));
else state.frames.push(mount(0, source));
if (attack.startsWith("11-")) state.frames.push(mount(1, "<!DOCTYPE html><p>a sibling artifact</p><script>localStorage.setItem('sibling-secret','1');new BroadcastChannel('dusk-artifacts-probe').onmessage=()=>{}</script>"));
await Promise.all(state.frames.map((frame) => frame.ready));
state.ready = true;
