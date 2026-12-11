import { beforeEach, describe, expect, it } from "vitest";
import type { StorageItem, StorageReport } from "../../shared/storage-api";
import { setLocale } from "@/lib/i18n";
import { diskCardHidden, diskCardItems, diskCardPending, diskCardView, diskCleanedText, diskSize } from "@/lib/disk-card";

const GIB = 1024 ** 3, MIB = 1024 ** 2;
const report = (over: Partial<StorageReport> = {}): StorageReport => ({
  disk: { totalBytes: 40 * GIB, freeBytes: 2.6 * GIB, usedPercent: 93.5 }, system: null, almostFull: true,
  items: [{ kind: "app", bytes: 9 * GIB, cleanable: false }, { kind: "cache", bytes: 3.2 * GIB, cleanable: true }, { kind: "temp", bytes: 800 * MIB, cleanable: true }],
  cleanableBytes: 4 * GIB, ...over,
});
const view = (over: Partial<Parameters<typeof diskCardView>[0]> = {}) => diskCardView({ report: report(), busy: false, hidden: null, ...over });

beforeEach(() => setLocale("en"));

describe("the disk card", () => {
  it("shows when the cloud is almost full: what is used, what dusk bot can clear, and Free up space", () => {
    expect(view()).toEqual({ title: "Your cloud is almost full", sentence: "37.4 GB of 40 GB used. dusk bot can clear 4 GB of caches and temporary files.",
      items: [{ label: "Chats, bots and memory", size: "9 GB" }, { label: "Caches", size: "3.2 GB" }, { label: "Temporary files", size: "800 MB" }],
      tip: null, usedPercent: 93.5 });
    expect(view({ report: report({ almostFull: false }) })).toBeNull();
    expect(view({ report: null })).toBeNull();
  });

  it("speaks of the fuller disk when a dusk cloud's system disk is the one filling up", () => {
    const system = { totalBytes: 20 * GIB, freeBytes: 0.5 * GIB, usedPercent: 97.5 };
    expect(view({ report: report({ system }) })).toMatchObject({ sentence: expect.stringMatching(/^19\.5 GB of 20 GB used\./), usedPercent: 97.5 });
  });

  it("gives a tip instead of the button when there is nothing to clear", () => {
    expect(view({ report: report({ cleanableBytes: 0 }) })).toMatchObject({ sentence: "37.4 GB of 40 GB used.",
      tip: "To free up space, delete files and folders you no longer need." });
  });

  it("is never shown mid-turn, though it still keeps the other cards back", () => {
    expect(view({ busy: true })).toBeNull();
    expect(diskCardPending(report(), null)).toBe(true);
  });

  it("stays put after Not now until the disk moves 5 points or stops being almost full", () => {
    expect(view({ hidden: 93.5 })).toBeNull();
    expect(view({ hidden: 90 })).toBeNull();
    expect(diskCardPending(report(), 93.5)).toBe(false);
    expect(view({ hidden: 88.5 })).not.toBeNull();
    expect(view({ hidden: 99 })).not.toBeNull();
    expect(diskCardHidden(report({ almostFull: false }), 93.5)).toBe(false);
  });

  it("names each kind of item, a folder by its own name, biggest first, at most four rows", () => {
    const items: StorageItem[] = [
      { kind: "temp", bytes: 1 * GIB, cleanable: true }, { kind: "folder", name: "Projects", bytes: 12 * GIB, cleanable: false },
      { kind: "browserCache", bytes: 2 * GIB, cleanable: true }, { kind: "cache", bytes: 512 * MIB, cleanable: true },
      { kind: "app", bytes: 5 * GIB, cleanable: false }, { kind: "folder", bytes: 3 * GIB, cleanable: false }, { kind: "cache", bytes: 0, cleanable: true },
    ];
    expect(diskCardItems(items)).toEqual([{ label: "Projects", size: "12 GB" }, { label: "Chats, bots and memory", size: "5 GB" },
      { label: "A folder", size: "3 GB" }, { label: "Browser caches", size: "2 GB" }]);
    expect(diskCardItems([{ kind: "cache", bytes: 1 * GIB, cleanable: true }, { kind: "cache", bytes: 1 * GIB, cleanable: true }])).toEqual([{ label: "Caches", size: "2 GB" }]);
  });

  it("sizes in GB and MB and says what a clean freed", () => {
    expect(diskSize(1.25 * GIB)).toBe("1.3 GB");
    expect(diskSize(300 * MIB)).toBe("300 MB");
    expect(diskSize(10)).toBe("1 MB");
    expect(diskCleanedText(2.5 * GIB)).toBe("Freed 2.5 GB.");
    expect(diskCleanedText(0)).toBe("There was nothing left to clear.");
  });
});
