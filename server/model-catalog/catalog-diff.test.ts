import { afterEach, expect, it, vi } from "vitest";
import { catalogDiff } from "./catalog.ts";
import type { ModelCatalog, CatalogProvider, CatalogModel } from "./catalog.ts";

function model(overrides: Partial<CatalogModel> = {}): CatalogModel {
  return {
    id: overrides.id ?? "model-x",
    name: overrides.name ?? "Model X",
    tool_call: true,
    reasoning: false,
    attachment: false,
    modalities: { input: ["text"] },
    ...overrides,
  };
}

function provider(id: string, models: Record<string, CatalogModel>): CatalogProvider {
  return { id, name: id, env: [], models };
}

afterEach(() => vi.unstubAllEnvs());

it("reports added, removed, and changed models per provider", () => {
  const current: ModelCatalog = {
    origin: "current",
    updatedAt: "2026-12-17T00:00:00.000Z",
    providers: {
      openrouter: provider("openrouter", {
        "a/new-model": model({ id: "a/new-model" }),
        "b/changed": model({ id: "b/changed", name: "New Name" }),
      }),
      groq: provider("groq", {
        "c/kept": model({ id: "c/kept" }),
      }),
    },
  };
  const previous: ModelCatalog = {
    origin: "previous",
    updatedAt: "2026-12-16T00:00:00.000Z",
    providers: {
      openrouter: provider("openrouter", {
        "b/changed": model({ id: "b/changed", name: "Old Name" }),
        "d/removed": model({ id: "d/removed" }),
      }),
      groq: provider("groq", {
        "c/kept": model({ id: "c/kept" }),
      }),
    },
  };
  const d = catalogDiff(current, previous);
  expect(d).toHaveLength(1);
  expect(d[0].provider).toBe("openrouter");
  expect(d[0].added).toContain("a/new-model");
  expect(d[0].removed).toContain("d/removed");
  expect(d[0].changed).toContain("b/changed");
});

it("returns empty array when nothing changed", () => {
  const m = model({ id: "a/model" });
  const current: ModelCatalog = {
    origin: "current",
    updatedAt: "2026-12-17T00:00:00.000Z",
    providers: { openrouter: provider("openrouter", { "a/model": m }) },
  };
  const previous: ModelCatalog = {
    origin: "previous",
    updatedAt: "2026-12-16T00:00:00.000Z",
    providers: { openrouter: provider("openrouter", { "a/model": m }) },
  };
  expect(catalogDiff(current, previous)).toEqual([]);
});

it("reports a brand-new provider as all added", () => {
  const current: ModelCatalog = {
    origin: "current",
    updatedAt: "2026-12-17T00:00:00.000Z",
    providers: { newprov: provider("newprov", { "x/one": model({ id: "x/one" }) }) },
  };
  const previous: ModelCatalog = {
    origin: "previous",
    updatedAt: "2026-12-16T00:00:00.000Z",
    providers: {},
  };
  const d = catalogDiff(current, previous);
  expect(d).toHaveLength(1);
  expect(d[0].added).toEqual(["x/one"]);
  expect(d[0].removed).toEqual([]);
  expect(d[0].changed).toEqual([]);
});
