import { describe, expect, it } from "vitest";
import { markConnectAppsReturn, markTemplatesHandoff, takeConnectAppsReturn, takeTemplatesHandoff } from "./SidebarTemplates";

describe("templates handoff", () => {
  it("is taken once, by the Templates that opens after another dialog", () => {
    expect(takeTemplatesHandoff()).toBe(false);
    markTemplatesHandoff();
    expect(takeTemplatesHandoff()).toBe(true);
    expect(takeTemplatesHandoff()).toBe(false);
  });

  it("back to Connect apps is taken once, by the Connect apps that opens next, and never opens Templates in place", () => {
    expect(takeConnectAppsReturn()).toBe(false);
    markConnectAppsReturn();
    expect(takeTemplatesHandoff()).toBe(false);
    expect(takeConnectAppsReturn()).toBe(true);
    expect(takeConnectAppsReturn()).toBe(false);
  });
});
