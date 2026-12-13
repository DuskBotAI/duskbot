import { useState } from "react";
import { X } from "../icons";

const STORAGE_KEY = "silas.firstUseHints.v1";

export type FirstUseHintId = "streaming" | "queue" | "stop";

function readSeen(): Set<string> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.filter((item): item is string => typeof item === "string")) : new Set();
  } catch {
    return new Set();
  }
}

export function markFirstUseHintSeen(id: FirstUseHintId): void {
  const seen = readSeen();
  if (seen.has(id)) return;
  seen.add(id);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...seen]));
  } catch {
    // ignore storage errors
  }
}

export function isFirstUseHintSeen(id: FirstUseHintId): boolean {
  return readSeen().has(id);
}

export function FirstUseHint({
  id,
  text,
}: {
  id: FirstUseHintId;
  text: string;
}) {
  const [dismissed, setDismissed] = useState(() => isFirstUseHintSeen(id));
  if (dismissed) return null;

  const dismiss = () => {
    markFirstUseHintSeen(id);
    setDismissed(true);
  };

  return (
    <div
      role="status"
      data-first-use-hint={id}
      className="mb-2 flex items-center justify-between gap-2 rounded-full bg-ink/[0.05] px-3.5 py-1.5 text-[12px] leading-4 text-ink-secondary transition-opacity duration-150 motion-reduce:transition-none"
    >
      <span className="min-w-0 text-pretty">{text}</span>
      <button
        type="button"
        data-first-use-hint-dismiss={id}
        aria-label="Dismiss tip"
        onClick={dismiss}
        className="inline-flex size-5 shrink-0 items-center justify-center rounded-full text-ink-tertiary hover:bg-ink/[0.08] hover:text-ink"
      >
        <X size={12} aria-hidden="true" />
      </button>
    </div>
  );
}

export function ComposerUseHints({ busy, queued }: { busy: boolean; queued: boolean }) {
  return (
    <>
      {busy && (
        <FirstUseHint
          id="streaming"
          text="Streaming live — keep typing to queue your next message, or press Stop in the header to cancel."
        />
      )}
      {queued && (
        <FirstUseHint
          id="queue"
          text="Queued messages send automatically once this reply finishes — click Edit to adjust."
        />
      )}
    </>
  );
}
