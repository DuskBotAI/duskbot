import { describe, expect, it } from "vitest";
import { applyArtifactEdits } from "./edits.ts";

describe("artifact edits", () => {
  it("replace each exact passage in order", () => {
    expect(applyArtifactEdits("<button>Go</button><p>hi</p>", [{ find: "Go", replace: "Start" }, { find: "Start</button>", replace: "Start</button><button>Reset</button>" }]))
      .toEqual({ ok: true, text: "<button>Start</button><button>Reset</button><p>hi</p>" });
  });

  it("refuse a passage that is missing, repeated or empty, naming which edit", () => {
    const missing = applyArtifactEdits("a b", [{ find: "a", replace: "x" }, { find: "zzz", replace: "y" }]);
    expect(missing).toMatchObject({ ok: false });
    expect(!missing.ok && missing.error).toContain("Edit 2 (find \"zzz\") matches nothing");
    const twice = applyArtifactEdits("a a", [{ find: "a", replace: "b" }]);
    expect(!twice.ok && twice.error).toContain("matches more than once");
    expect(applyArtifactEdits("a", [{ find: "", replace: "b" }]).ok).toBe(false);
  });
});
