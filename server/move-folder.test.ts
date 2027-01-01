import { describe, expect, it, vi } from "vitest";

import { moveFolder } from "./move-folder.ts";

const held = () => Object.assign(new Error("EPERM: operation not permitted, rename"), { code: "EPERM", syscall: "rename" });

describe("moveFolder", () => {
  it("waits out a folder Windows holds for a moment", async () => {
    const move = vi.fn().mockRejectedValueOnce(held()).mockRejectedValueOnce(held()).mockResolvedValue(undefined);
    const wait = vi.fn(async () => {});
    await moveFolder("staging", "1.19.4", { platform: "win32", move, wait });
    expect(move).toHaveBeenCalledTimes(3);
    expect(wait).toHaveBeenCalledTimes(2);
  });

  it("gives up with the real error when it stays held, and never waits elsewhere or on another failure", async () => {
    const wait = vi.fn(async () => {});
    await expect(moveFolder("a", "b", { platform: "win32", move: vi.fn().mockRejectedValue(held()), wait })).rejects.toMatchObject({ code: "EPERM" });
    expect(wait).toHaveBeenCalledTimes(6);
    wait.mockClear();
    await expect(moveFolder("a", "b", { platform: "linux", move: vi.fn().mockRejectedValue(held()), wait })).rejects.toMatchObject({ code: "EPERM" });
    await expect(moveFolder("a", "b", { platform: "win32", move: vi.fn().mockRejectedValue(Object.assign(new Error("x"), { code: "ENOENT" })), wait })).rejects.toMatchObject({ code: "ENOENT" });
    expect(wait).not.toHaveBeenCalled();
  });
});
