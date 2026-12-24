// Local live-docs demo: the real live server and DocEditor on loopback, with throwaway signed tokens.
//   node apps/artifacts/server/live/dev-demo.ts [--port 5410]
// then open http://artifacts.localhost:5410/?as=Ada&role=owner and, in another browser profile, ?as=Bo&role=editor
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { createServer as createVite } from "vite";
import type { Role } from "../../../../shared/artifacts.ts";
import { markdownToDoc } from "../../../../shared/artifacts-doc-markdown.ts";
import { createLive } from "./hocuspocus.ts";
import { memoryDocRepo, memoryVersionSink } from "./persistence.ts";
import type { LiveGrant } from "./types.ts";

const port = Number(process.argv[process.argv.indexOf("--port") + 1]) || 5410;
const ROOT = fileURLToPath(new URL("../../../../", import.meta.url));
const DEMO_ID = "a" + "demo00000000000000001";
const ROLES = new Set<Role>(["viewer", "commenter", "editor", "owner"]);
const key = randomBytes(32);

function sign(grant: LiveGrant & { exp: number }): string {
  const body = Buffer.from(JSON.stringify(grant)).toString("base64url");
  return `${body}.${createHmac("sha256", key).update(body).digest("base64url")}`;
}

function verify(token: string): LiveGrant | null {
  const [body, mac] = token.split(".");
  if (!body || !mac) return null;
  const want = createHmac("sha256", key).update(body).digest();
  const got = Buffer.from(mac, "base64url");
  if (got.length !== want.length || !timingSafeEqual(got, want)) return null;
  const grant = JSON.parse(Buffer.from(body, "base64url").toString()) as LiveGrant & { exp: number };
  return grant.exp > Date.now() ? grant : null;
}

const SEED = `# Launch plan for the spring release

Everyone edits this together. Type **/** for blocks, select text to format it.

## What ships

- Shared documents with live cursors
- Export to Markdown, Word and PDF
- [x] Sync engine on Yjs
- [ ] Final copy review

> [!TIP]
> Bots write here too. Their edits merge with yours instead of replacing them.

## Numbers

| Week | Docs created | Editors |
| --- | --- | --- |
| 1 | 128 | 41 |
| 2 | 312 | 97 |

\`\`\`ts
const doc = await artifacts.create({ kind: "doc", title: "Launch plan" });
\`\`\`
`;

const live = createLive({
  verifyLiveToken: verify,
  allowedOrigins: [`http://artifacts.localhost:${port}`, `http://127.0.0.1:${port}`, `http://localhost:${port}`],
  repo: memoryDocRepo(),
  sink: memoryVersionSink(),
  log: (msg, detail) => console.log(`[live] ${msg}`, detail ?? ""),
});
await live.docStore.applyPm(DEMO_ID, markdownToDoc(SEED), { accountId: "demo-owner", botName: "Nova" });

const ENTRY = "virtual:doc-demo";
const vite = await createVite({
  root: ROOT,
  configFile: false,
  cacheDir: `${ROOT}.dusk-scratch/vite-artifacts-demo`,
  appType: "custom",
  logLevel: "warn",
  server: { middlewareMode: true, hmr: false },
  optimizeDeps: { entries: ["apps/artifacts/web/src/components/DocEditor.tsx"] },
  plugins: [
    react(),
    {
      name: "doc-demo-entry",
      resolveId: (id) => (id === ENTRY ? `\0${ENTRY}.js` : null),
      load: (id) =>
        id === `\0${ENTRY}.js`
          ? `import { createElement } from "react";
import { createRoot } from "react-dom/client";
import { DocEditor } from "/apps/artifacts/web/src/components/DocEditor.tsx";
import { configureLive } from "/apps/artifacts/web/src/lib/live.ts";
const q = new URLSearchParams(location.search);
configureLive({ getToken: async (id) => (await (await fetch("/v1/artifacts/" + id + "/live-token?" + q, { method: "POST" })).json()).token });
createRoot(document.getElementById("root")).render(createElement(DocEditor, { id: "${DEMO_ID}", role: q.get("role") ?? "owner", title: "Launch plan for the spring release" }));`
          : null,
    },
  ],
});

const PAGE = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>dusk Artifacts doc demo</title><style>html,body{margin:0;background:#fff}:root[data-theme=dark] body{background:#141414}</style>
<script>const t=new URLSearchParams(location.search).get("theme");if(t)document.documentElement.dataset.theme=t;</script></head>
<body><div id="root"></div><script type="module" src="/@id/${ENTRY}"></script></body></html>`;

const server = createServer((req, res) => {
  const url = new URL(req.url ?? "/", "http://x");
  const tokenRoute = /^\/v1\/artifacts\/(a[a-z0-9]{21})\/live-token$/.exec(url.pathname);
  if (tokenRoute && req.method === "POST") {
    const role = url.searchParams.get("role") as Role;
    const name = (url.searchParams.get("as") ?? "Guest").slice(0, 40);
    const grant = { artifactId: tokenRoute[1], accountId: url.searchParams.get("anon") ? null : `dev-${name.toLowerCase()}`, role: ROLES.has(role) ? role : "viewer", name, exp: Date.now() + 5 * 60_000 };
    res.setHeader("content-type", "application/json");
    res.end(JSON.stringify({ token: sign(grant) }));
    return;
  }
  if (url.pathname === "/favicon.ico") {
    res.statusCode = 204;
    res.end();
    return;
  }
  if (url.pathname === "/" || url.pathname === "/index.html") {
    void vite.transformIndexHtml(url.pathname, PAGE).then((html) => {
      res.setHeader("content-type", "text/html");
      res.end(html);
    });
    return;
  }
  vite.middlewares(req, res, () => {
    res.statusCode = 404;
    res.end();
  });
});
server.on("upgrade", (req, socket, head) => {
  if (!live.handleUpgrade(req, socket, head)) socket.destroy();
});
server.listen(port, "127.0.0.1", () => console.log(`doc demo on http://artifacts.localhost:${port}/?as=Ada&role=owner`));

const stop = async () => {
  await live.destroy();
  await vite.close();
  server.close();
  process.exit(0);
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
