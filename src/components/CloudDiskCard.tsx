import { useEffect, useState } from "react";
import { Loader2 } from "../icons";

import type { StorageCleanResult, StorageReport } from "../../shared/storage-api";
import { CloudRoomCard } from "./CloudRoomCard";
import { CloudUsageCard } from "./CloudUsageMeter";
import { unlessRefused } from "@/lib/admin-scope";
import { diskCardPending, diskCardView, diskCleanedText, fullestDisk, readDiskCardHidden, rememberDiskCardHidden, type DiskCardView } from "@/lib/disk-card";
import { t } from "@/lib/i18n";
import { roomCardBusy } from "@/lib/room-card";
import { api, useStore } from "@/state/store";

const STORAGE_REFRESH_MS = 3 * 60_000;

export type DiskCleanPhase = { kind: "idle" } | { kind: "cleaning" } | { kind: "failed" } | { kind: "cleaned"; freedBytes: number };

export function CloudDiskCardView({ view, phase, onFree, onNotNow }: {
  view: DiskCardView | null; phase: DiskCleanPhase; onFree: () => void; onNotNow: () => void;
}) {
  if (phase.kind === "cleaned") {
    return (
      <section data-cloud-disk-card="cleaned" className="mb-2 rounded-xl bg-composer p-3 text-ink ring-[0.5px] ring-transparent">
        <p role="status" className="text-[12px] leading-relaxed text-ink">{diskCleanedText(phase.freedBytes)}</p>
        <button type="button" className="ui-button mt-2.5 w-full justify-center" onClick={onNotNow}>{t("roomCard.gotIt")}</button>
      </section>
    );
  }
  if (!view) return null;
  const cleaning = phase.kind === "cleaning";
  return (
    <section aria-labelledby="cloud-disk-card-title" data-cloud-disk-card={view.tip ? "tip" : "clean"}
      className="mb-2 rounded-xl bg-composer p-3 text-ink ring-[0.5px] ring-transparent">
      <h2 id="cloud-disk-card-title" className="text-[13px] font-semibold leading-5">{view.title}</h2>
      <p className="mt-1 text-[12px] leading-relaxed text-ink">{view.sentence}</p>
      {view.items.length > 0 && (
        <ul aria-label={t("diskCard.usingSpace")} className="mt-1.5">
          {view.items.map((item) => (
            <li key={item.label} className="flex items-baseline justify-between gap-3 text-[12px] leading-5 text-ink-secondary">
              <span className="min-w-0 truncate">{item.label}</span>
              <span className="shrink-0 tabular-nums">{item.size}</span>
            </li>
          ))}
        </ul>
      )}
      {view.tip ? <>
        <p className="mt-1.5 text-[12px] leading-relaxed text-ink-secondary">{view.tip}</p>
        <button type="button" className="ui-button mt-2.5 w-full justify-center" onClick={onNotNow}>{t("roomCard.gotIt")}</button>
      </> : (
        <div className="mt-2.5 flex items-center gap-2">
          <button type="button" className="ui-button ui-button-primary min-w-0 flex-1 justify-center gap-1.5" disabled={cleaning} onClick={onFree}>
            {cleaning && <Loader2 size={13} className="animate-spin" aria-hidden="true" />}
            {t("diskCard.free")}
          </button>
          <button type="button" className="ui-button min-w-0 flex-1 justify-center" disabled={cleaning} onClick={onNotNow}>{t("roomCard.notNow")}</button>
        </div>
      )}
      {phase.kind === "failed" && <p role="alert" className="mt-2 text-[12px] leading-relaxed text-danger">{t("diskCard.failed")}</p>}
    </section>
  );
}

const readStorage = () => unlessRefused<StorageReport | null>("/api/storage", () => api<StorageReport>("/api/storage", { background: true }), null);

function useStorageReport(cloudHome: boolean) {
  const [report, setReport] = useState<StorageReport | null>(null);
  useEffect(() => {
    if (!cloudHome) { setReport(null); return; }
    let active = true;
    const read = () => void readStorage().then((next) => { if (active) setReport(next); }, (cause: unknown) => console.warn("[disk-card]", cause));
    const timer = setInterval(read, STORAGE_REFRESH_MS);
    window.addEventListener("focus", read);
    read();
    return () => { active = false; clearInterval(timer); window.removeEventListener("focus", read); };
  }, [cloudHome]);
  return [report, setReport] as const;
}

/** The sidebar's foot and the phone's bar hold one card at a time: a dusk cloud that is almost full first, since chats,
 * bots and memory need that space, then the room card and the usage card. */
export function SidebarCloudCards() {
  const { state } = useStore();
  const [report, setReport] = useStorageReport(state.config?.cloudHome === true);
  const [hidden, setHidden] = useState(readDiskCardHidden);
  const [phase, setPhase] = useState<DiskCleanPhase>({ kind: "idle" });
  useEffect(() => {
    if (report && !report.almostFull && hidden !== null) { rememberDiskCardHidden(null); setHidden(null); }
  }, [report, hidden]);

  const held = phase.kind === "cleaning" || phase.kind === "cleaned";
  if (!held && !diskCardPending(report, hidden)) return <><CloudRoomCard /><CloudUsageCard /></>;
  const view = diskCardView({ report, busy: !held && roomCardBusy(state.bots, false), hidden });
  const notNow = () => {
    const usedPercent = report?.almostFull ? fullestDisk(report).usedPercent : null;
    rememberDiskCardHidden(usedPercent);
    setHidden(usedPercent);
    setPhase({ kind: "idle" });
  };
  const free = () => {
    setPhase({ kind: "cleaning" });
    api<StorageCleanResult>("/api/storage/clean", { method: "POST" }).then((result) => {
      setReport(result.storage);
      setPhase({ kind: "cleaned", freedBytes: result.freedBytes });
    }, (cause: unknown) => {
      console.warn("[disk-card] clean failed:", cause);
      setPhase({ kind: "failed" });
    });
  };
  return <CloudDiskCardView view={view} phase={phase} onFree={free} onNotNow={notNow} />;
}
