import { useEffect, useState } from "react";
import { Check } from "lucide-react";

import { ApiError } from "../lib/api";
import { api } from "../lib/client";
import type { ReportReason } from "../lib/contract";
import { Button, Dialog, Spinner, cn } from "./ui";

const REASONS: Array<{ value: ReportReason; label: string }> = [
  { value: "phishing", label: "Tries to steal logins or passwords" },
  { value: "scam", label: "Scam or fraud" },
  { value: "malware", label: "Harmful download or code" },
  { value: "sexual", label: "Sexual content" },
  { value: "violence", label: "Violence or threats" },
  { value: "hate", label: "Hate speech" },
  { value: "harassment", label: "Harassment or bullying" },
  { value: "privacy", label: "Shares someone's private information" },
  { value: "copyright", label: "Copies someone else's work" },
  { value: "other", label: "Something else" },
];

type Phase = "form" | "sending" | "failed" | "sent";

export function ReportDialog({ open, onClose, id, version }: { open: boolean; onClose: () => void; id: string; version?: number }) {
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState("");
  const [phase, setPhase] = useState<Phase>("form");
  const [error, setError] = useState("");
  useEffect(() => { if (open) { setPhase("form"); setError(""); } }, [open]);

  const send = async () => {
    if (!reason) return;
    setPhase("sending");
    try {
      await api.report(id, { reason, details: details.trim() || undefined, version });
      setPhase("sent");
      setReason(null);
      setDetails("");
    } catch (e) {
      setError(e instanceof ApiError && e.code === "rate_limited" ? "You've sent a lot of reports. Try again in an hour." : "The report didn't go through. Try again.");
      setPhase("failed");
    }
  };

  return (
    <Dialog open={open} onClose={onClose} label="Report this artifact" width={440}>
      <div className="rounded-[22px] bg-panel p-1">
        <div className="rounded-[18px] bg-sheet px-5 pb-4 pt-5">
          {phase === "sent" ? (
            <div className="flex flex-col items-center gap-3 py-6 text-center" aria-live="polite">
              <span className="flex size-10 items-center justify-center rounded-full bg-ink/[0.06]"><Check size={18} aria-hidden="true" /></span>
              <div>
                <h2 className="text-[16px] font-medium">Thanks. We'll review this.</h2>
                <p className="mt-1 text-[13.5px] text-ink-secondary">If it breaks the dusk bot terms, we take it down.</p>
              </div>
            </div>
          ) : (
            <>
              <h2 className="text-[16px] font-medium leading-6">Report this artifact</h2>
              <p className="mt-1 text-[13.5px] leading-5 text-ink-secondary">What's wrong with it? The person who made it won't see who reported.</p>
              <fieldset className="mt-4">
                <legend className="sr-only">Reason</legend>
                <div className="-mx-2 flex flex-col">
                  {REASONS.map((r) => (
                    <label key={r.value} className="flex h-9 cursor-pointer items-center gap-3 rounded-[10px] px-2 text-[14px] hover:bg-ink/[0.04]">
                      <input type="radio" name="report-reason" value={r.value} checked={reason === r.value} onChange={() => setReason(r.value)} className="peer sr-only" />
                      <span aria-hidden="true" className={cn("flex size-[18px] shrink-0 items-center justify-center rounded-full transition-colors duration-(--dur-quick) peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus", reason === r.value ? "bg-ink" : "bg-ink/[0.1]")}>
                        <span className={cn("size-1.5 rounded-full bg-app transition-[transform,opacity] duration-(--dur-quick)", reason === r.value ? "scale-100 opacity-100" : "scale-50 opacity-0")} />
                      </span>
                      {r.label}
                    </label>
                  ))}
                </div>
              </fieldset>
              <label className="mt-3 block">
                <span className="text-[13px] text-ink-secondary">Anything else we should know <span className="text-ink-tertiary">(optional)</span></span>
                <textarea
                  value={details}
                  maxLength={1000}
                  onChange={(e) => setDetails(e.target.value)}
                  rows={3}
                  className="mt-1.5 block w-full resize-none rounded-[12px] bg-ink/[0.05] px-3 py-2 text-[14px] leading-5 outline-none placeholder:text-ink-tertiary focus:bg-ink/[0.07] focus-visible:outline-2 focus-visible:outline-focus"
                />
              </label>
              {phase === "failed" && <p role="alert" className="mt-2 text-[13px] text-danger">{error}</p>}
            </>
          )}
        </div>
        <div className="flex items-center justify-end gap-2 px-3 py-2.5">
          {phase === "sent" ? <Button tone="primary" onClick={onClose}>Done</Button> : (
            <>
              <Button tone="ghost" onClick={onClose}>Cancel</Button>
              <Button tone="primary" disabled={!reason || phase === "sending"} aria-busy={phase === "sending"} onClick={() => void send()}>
                {phase === "sending" && <Spinner />}{phase === "failed" ? "Try again" : "Report"}
              </Button>
            </>
          )}
        </div>
      </div>
    </Dialog>
  );
}
