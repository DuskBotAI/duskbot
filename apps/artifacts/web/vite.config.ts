import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));
// the artifacts service (apps/artifacts/server/main.ts) answers /v1 and serves the built app from ./dist
const service = process.env.DUSK_ARTIFACTS_SERVICE || "http://127.0.0.1:5410";
// "<opaque|site> <origin>" for the user-content host; left as the placeholder, the service fills it from its own config
// when it serves the page, and with neither the page works it out from its own host name
const usercontent = process.env.DUSK_ARTIFACTS_USERCONTENT?.trim();

export default defineConfig({
  root: here("."),
  base: "/",
  cacheDir: here("../../../.dusk-scratch/vite-artifacts"),
  plugins: [react(), tailwindcss(), {
    name: "dusk-usercontent-meta",
    transformIndexHtml: (page) => (usercontent && /^(opaque|site) https?:\/\/[^/\s"]+$/.test(usercontent) ? page.replace("__DUSK_USERCONTENT__", usercontent) : page),
  }],
  resolve: { alias: { "@": here("../../../src") } },
  build: { outDir: here("./dist"), emptyOutDir: true },
  worker: { format: "es" },
  server: {
    host: "127.0.0.1",
    port: Number(process.env.DUSK_ARTIFACTS_WEB_PORT) || 5411,
    // a worktree may link node_modules from another checkout; its fonts must still be served
    fs: { allow: [here("../../.."), realpathSync(here("../../../node_modules"))] },
    proxy: { "/v1/live": { target: service.replace(/^http/, "ws"), ws: true }, "/v1": { target: service }, "/auth": { target: service } },
  },
  preview: { host: "127.0.0.1", port: Number(process.env.DUSK_ARTIFACTS_WEB_PORT) || 5411 },
  test: {
    root: here("."),
    include: ["src/**/*.test.ts", "src/**/*.test.tsx"],
    environment: "node",
  },
});
