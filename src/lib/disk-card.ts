import type { DiskNumbers, StorageItem, StorageReport } from "../../shared/storage-api";
import { activeLocale, t } from "@/lib/i18n";
import type { LocaleKey } from "@/locales";

export interface DiskCardView {
  title: string;
  sentence: string;
  items: { label: string; size: string }[];
  tip: string | null;
  usedPercent: number;
}

const MAX_ITEMS = 4;
const COMES_BACK_AT_POINTS = 5;
const MIB = 1024 ** 2, GIB = 1024 ** 3;

const ITEM_LABEL: Record<Exclude<StorageItem["kind"], "folder">, LocaleKey> = {
  cache: "diskCard.item.cache", browserCache: "diskCard.item.browserCache", temp: "diskCard.item.temp", app: "diskCard.item.app",
};

export function diskSize(bytes: number): string {
  const number = (value: number) => new Intl.NumberFormat(activeLocale(), { maximumFractionDigits: 1 }).format(value);
  if (bytes >= GIB) return t("diskCard.size.gb", { size: number(bytes / GIB) });
  return t("diskCard.size.mb", { size: number(Math.max(1, Math.round(bytes / MIB))) });
}

export function fullestDisk(report: StorageReport): DiskNumbers {
  return report.system && report.system.usedPercent > report.disk.usedPercent ? report.system : report.disk;
}

const itemLabel = (item: StorageItem) => item.kind === "folder" ? item.name?.trim() || t("diskCard.item.folder") : t(ITEM_LABEL[item.kind]);

export function diskCardItems(items: readonly StorageItem[]): DiskCardView["items"] {
  const bytes = new Map<string, number>();
  for (const item of items) if (item.bytes > 0) bytes.set(itemLabel(item), (bytes.get(itemLabel(item)) ?? 0) + item.bytes);
  return [...bytes].sort((a, b) => b[1] - a[1]).slice(0, MAX_ITEMS).map(([label, size]) => ({ label, size: diskSize(size) }));
}

/** Not now holds until the report changes enough to say again: the disk stops being almost full, or moves 5 points. */
export function diskCardHidden(report: StorageReport, hidden: number | null): boolean {
  return hidden !== null && report.almostFull && Math.abs(fullestDisk(report).usedPercent - hidden) < COMES_BACK_AT_POINTS;
}

/** The disk card speaks first: while it has something to say (even held back mid-turn), the room and usage cards wait. */
export function diskCardPending(report: StorageReport | null, hidden: number | null): boolean {
  return Boolean(report?.almostFull) && !diskCardHidden(report!, hidden);
}

/** The card, or null: the disk isn't almost full, a turn is running (never shown mid-turn), or Not now still holds. */
export function diskCardView(input: { report: StorageReport | null; busy: boolean; hidden: number | null }): DiskCardView | null {
  const { report } = input;
  if (!report || input.busy || !diskCardPending(report, input.hidden)) return null;
  const disk = fullestDisk(report);
  const used = diskSize(disk.totalBytes - disk.freeBytes), total = diskSize(disk.totalBytes);
  const clears = report.cleanableBytes > 0;
  return {
    title: t("diskCard.title"),
    sentence: clears ? t("diskCard.sentence", { used, total, cleanable: diskSize(report.cleanableBytes) }) : t("diskCard.used", { used, total }),
    items: diskCardItems(report.items),
    tip: clears ? null : t("diskCard.tip"),
    usedPercent: disk.usedPercent,
  };
}

export const diskCleanedText = (freedBytes: number) => freedBytes > 0 ? t("diskCard.freed", { size: diskSize(freedBytes) }) : t("diskCard.freedNothing");

const HIDDEN_KEY = "duskbot.diskCard.hidden.v1";
export function readDiskCardHidden(): number | null {
  try {
    const value = Number.parseFloat(globalThis.localStorage?.getItem(HIDDEN_KEY) ?? "");
    return Number.isFinite(value) ? value : null;
  } catch { return null; }
}
export function rememberDiskCardHidden(usedPercent: number | null): void {
  try {
    if (usedPercent === null) globalThis.localStorage?.removeItem(HIDDEN_KEY);
    else globalThis.localStorage?.setItem(HIDDEN_KEY, String(usedPercent));
  } catch { /* Held back only until reload. */ }
}
