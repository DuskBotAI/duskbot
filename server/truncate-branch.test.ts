import fc from "fast-check";
import { expect, it } from "vitest";

import { truncateLeaf } from "./truncate-branch.ts";

it("for any branch and any cut, never cuts the first message and keeps exactly the messages before the cut", () => {
  const branch = fc.uniqueArray(fc.string({ minLength: 1, maxLength: 6 }), { minLength: 1, maxLength: 20 }).map((ids) => ids.map((id) => ({ id })));
  fc.assert(fc.property(branch, fc.nat(), (path, pick) => {
    const at = pick % path.length;
    const cut = truncateLeaf(path, path[at]!.id);
    if (at === 0) {
      expect(cut).toBeNull();
      return;
    }
    expect(cut!.removed.has(path[0]!.id)).toBe(false);
    expect(cut!.activeLeafId).toBe(path[at - 1]!.id);
    expect([...cut!.removed]).toEqual(path.slice(at).map((message) => message.id));
  }));
  expect(truncateLeaf([{ id: "a" }], "missing")).toBeNull();
});
