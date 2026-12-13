// @vitest-environment happy-dom
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

const { ArtifactLiveRow } = await import("./ArtifactLiveRow");

const draw = (draft: Parameters<typeof ArtifactLiveRow>[0]["draft"]) => {
  const host = document.createElement("div");
  host.innerHTML = renderToStaticMarkup(createElement(ArtifactLiveRow, { draft, look: "sheen" }));
  return { title: host.querySelector("[data-artifact-title]")?.textContent, icon: host.querySelector("[data-artifact-tile] svg")?.outerHTML ?? "" };
};

describe("the live row while the bot writes", () => {
  it("names nothing it does not know yet: no kind, no title, no word artifact", () => {
    const blank = draw({ action: "create" });
    expect(blank.title).toBe("Untitled");
    expect(blank.icon).not.toBe(draw({ action: "create", kind: "app" }).icon);
    expect(blank.icon).not.toBe(draw({ action: "create", kind: "doc" }).icon);
  });

  it("takes the kind's own name and icon once the call says it", () => {
    expect(draw({ action: "create", kind: "doc" }).title).toBe("New document");
    expect(draw({ action: "create", kind: "app" }).title).toBe("New app");
  });
});
