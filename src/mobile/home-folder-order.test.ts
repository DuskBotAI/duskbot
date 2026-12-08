import { describe, expect, it } from "vitest";
import { folderSlot, moveTo, orderedFolders, reorderedFolders } from "./home-folder-order";
import { homeFolders } from "./home-folders";

describe("the phone's folder order, shared with the desktop's sidebar", () => {
  it("shows folders in the workspace's order until someone saves one, then in the desktop's saved order", () => {
    expect(orderedFolders(["Research", "Ops", "Writing"], { order: [], simple: [] })).toEqual(["Research", "Ops", "Writing"]);
    expect(orderedFolders(["Research", "Ops", "Writing"], { order: [], simple: ["section:Writing", "section:Research", "section:Ops", "builtin:bots"] }))
      .toEqual(["Writing", "Research", "Ops"]);
  });

  it("puts a folder the saved order never named next to its neighbour in the workspace's order", () => {
    expect(orderedFolders(["Research", "Ops", "Writing", "Sales"], { order: [], simple: ["section:Writing", "section:Research", "section:Ops"] }))
      .toEqual(["Writing", "Sales", "Research", "Ops"]);
  });

  it("saves the phone's order where the desktop's sidebar reads it, keeping the desktop's own sections in their places", () => {
    const saved = reorderedFolders(["section:Research", "section:Ops", "section:Writing", "builtin:bots"], ["Writing", "Research", "Ops"]);
    expect(saved.filter((id) => id.startsWith("section:"))).toEqual(["section:Writing", "section:Research", "section:Ops"]);
    expect(saved.at(-1)).not.toBe("section:Ops");
    expect(orderedFolders(["Research", "Ops", "Writing"], { order: [], simple: saved })).toEqual(["Writing", "Research", "Ops"]);
  });

  it("passes a folder going up when its top crosses that folder's middle, and going down when its bottom does", () => {
    const above = [{ middle: 100, above: true }, { middle: 300, above: true }];
    expect(folderSlot(above, 500, 900)).toBe(2);
    expect(folderSlot(above, 290, 690)).toBe(1);
    expect(folderSlot(above, 90, 490)).toBe(0);
    const below = [{ middle: 600, above: false }, { middle: 800, above: false }];
    expect(folderSlot(below, 100, 590)).toBe(0);
    expect(folderSlot(below, 120, 610)).toBe(1);
    expect(folderSlot(below, 400, 810)).toBe(2);
    expect(moveTo(["a", "b", "c"], 2, 0)).toEqual(["c", "a", "b"]);
    expect(moveTo(["a", "b", "c"], 0, 2)).toEqual(["b", "c", "a"]);
  });

  it("orders the home list's folders by that order, any it does not name by name after them", () => {
    const entry = (id: string, folder?: string) => ({ id, at: 1, folder, unread: false });
    const { folders } = homeFolders([entry("a", "Ops"), entry("b", "Writing"), entry("c", "Alpha"), entry("d", "Research")], (one) => one.folder, ["Writing", "Research", "Ops"]);
    expect(folders.map((folder) => folder.name)).toEqual(["Writing", "Research", "Ops", "Alpha"]);
  });
});
