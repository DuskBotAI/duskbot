import { describe, expect, it } from "vitest";

import { timeoutStopScope } from "./browser-client.ts";

describe("a browser request that never answered", () => {
  it("stops only the MCP process on Windows, where a tree stop would close the daemon's Chrome and every tab", () => {
    expect(timeoutStopScope("win32")).toBe("transport");
    expect(timeoutStopScope("darwin")).toBe("tree");
    expect(timeoutStopScope("linux")).toBe("tree");
  });
});
