import { useCallback, useRef, useState } from "react";

import { toast } from "../lib/toast";
import type { DownloadAsk } from "../lib/bridge-host";
import { Button, Dialog } from "./ui";

type Ask =
  | { kind: "download"; ask: DownloadAsk; answer: (yes: boolean) => void }
  | { kind: "link"; url: string; answer: (yes: boolean) => void };

function size(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/** The questions an artifact can put to the person, asked in the app's own dialogs: save a file, leave for a link. */
export function useFrameDialogs() {
  const [ask, setAsk] = useState<Ask | null>(null);
  const [open, setOpen] = useState(false);
  const current = useRef<Ask | null>(null);

  const settle = useCallback((yes: boolean) => {
    current.current?.answer(yes);
    current.current = null;
    setOpen(false);
  }, []);

  const put = useCallback((next: Ask) => {
    current.current?.answer(false);
    current.current = next;
    setAsk(next);
    setOpen(true);
  }, []);

  const confirmDownload = useCallback((d: DownloadAsk) => new Promise<boolean>((answer) => put({ kind: "download", ask: d, answer })), [put]);
  const confirmLink = useCallback((url: string) => new Promise<boolean>((answer) => put({ kind: "link", url, answer })), [put]);
  const notice = useCallback((n: { kind: "alert" | "confirm" | "prompt"; text: string }) => {
    toast(n.text ? `This artifact says: ${n.text.slice(0, 160)}` : "This artifact tried to show a message");
  }, []);

  const element = (
    <Dialog open={open} onClose={() => settle(false)} label={ask?.kind === "link" ? "Open a link" : "Save a file"} width={420}>
      <div data-frame-ask={ask?.kind} className="rounded-[22px] bg-panel p-1">
        <div className="rounded-[18px] bg-sheet px-5 py-5">
          {ask?.kind === "download" ? (
            <>
              <h2 className="text-[16px] font-medium leading-6">Save “{ask.ask.name}”?</h2>
              <p className="mt-1 text-[13.5px] leading-5 text-ink-secondary">This artifact wants to save a file to your computer.</p>
              <p className="mt-3 flex items-baseline justify-between gap-3 rounded-[10px] bg-ink/[0.04] px-3 py-2 text-[13px]">
                <span className="min-w-0 truncate font-mono text-[12.5px]">{ask.ask.name}</span>
                <span className="shrink-0 tabular-nums text-ink-tertiary">{size(ask.ask.bytes)}</span>
              </p>
            </>
          ) : ask?.kind === "link" ? (
            <>
              <h2 className="text-[16px] font-medium leading-6">You're leaving dusk bot</h2>
              <p className="mt-1 text-[13.5px] leading-5 text-ink-secondary">The artifact wants to open this page. Only go if you trust where it leads.</p>
              <p className="mt-3 break-all rounded-[10px] bg-ink/[0.04] px-3 py-2 font-mono text-[12.5px] leading-5">{ask.url}</p>
            </>
          ) : null}
        </div>
        <div className="flex justify-end gap-2 px-2 py-2">
          <Button tone="ghost" onClick={() => settle(false)}>Cancel</Button>
          <Button tone="primary" onClick={() => settle(true)}>{ask?.kind === "link" ? "Open link" : "Save"}</Button>
        </div>
      </div>
    </Dialog>
  );

  return { confirmDownload, confirmLink, notice, element };
}
