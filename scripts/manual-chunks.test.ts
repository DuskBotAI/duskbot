import { describe, expect, it } from "vitest";
import { manualChunks, treeshake } from "./manual-chunks.ts";

const pnpm = (name: string) => `/repo/node_modules/.pnpm/${name}@1.0.0/node_modules/${name}/index.js`;

describe("manualChunks", () => {
  it("puts the markdown stack in one chunk, found through the pnpm store or a plain node_modules", () => {
    for (const name of ["react-markdown", "remark-gfm", "mdast-util-from-markdown", "micromark-util-symbol", "unified", "vfile-message"]) {
      expect(manualChunks(pnpm(name)), name).toBe("vendor-markdown");
    }
    expect(manualChunks("/repo/node_modules/remark-math/index.js")).toBe("vendor-markdown");
  });

  it("keeps React and KaTeX out of the markdown chunk, so launch loads neither a formula renderer nor extra React", () => {
    expect(manualChunks(pnpm("katex"))).toBe("vendor-katex");
    expect(manualChunks(pnpm("react-dom"))).toBe("vendor-react");
    expect(manualChunks(pnpm("rehype-katex"))).toBeUndefined();
  });

  it("gives English its own chunk and leaves every other module to Rollup", () => {
    expect(manualChunks("/repo/src/locales/en.json")).toBe("locale-en");
    expect(manualChunks("/repo/src/locales/de.json")).toBeUndefined();
    expect(manualChunks("/repo/src/App.tsx")).toBeUndefined();
    expect(manualChunks(pnpm("yaml"))).toBeUndefined();
  });

  it("scopes a package by its @scope/name", () => {
    expect(manualChunks("/repo/node_modules/@ungap/structured-clone/esm/index.js")).toBe("vendor-markdown");
    expect(manualChunks("/repo/node_modules/@tanstack/virtual-core/index.js")).toBeUndefined();
  });
});

describe("treeshake", () => {
  it("lets an unused import of KaTeX go, and keeps every other module's load-time code", () => {
    expect(treeshake.moduleSideEffects(pnpm("katex"))).toBe(false);
    expect(treeshake.moduleSideEffects(pnpm("react"))).toBe(true);
    expect(treeshake.moduleSideEffects("/repo/src/App.tsx")).toBe(true);
  });
});
