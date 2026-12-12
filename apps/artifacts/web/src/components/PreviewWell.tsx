import { useEffect, useRef, useState, type ReactNode, type Ref } from "react";

import { PreviewFrame, type PreviewFrameHandle, type PreviewFrameProps } from "./PreviewFrame";
import { Button, cn } from "./ui";

type Phase = "loading" | "ready" | "failed" | "stuck" | "left";

/** The desktop app refuses a navigation of the app's own frame, then fires this on the page. */
export const FRAME_LEFT_EVENT = "dusk-frame-left";

/** Long enough for a heavy app on a slow connection; past it the frame has almost always failed to come up. */
const STUCK_MS = 12_000;
/** The shim batches error notes every 100ms but sends "rendered" at once, so errors from the first load can land after it. */
const SETTLE_MS = 250;

export interface PreviewWellProps extends PreviewFrameProps {
  ref?: Ref<PreviewFrameHandle>;
  /** The fix offered when the app throws before it has drawn anything; "Show the app" is always next to it. */
  failAction?: ReactNode;
  failSecondary?: boolean;
}

/**
 * An app preview with its own states: the page's shape while the frame starts, then the app; a plain card in the well
 * when the app throws before it has drawn anything; a retry when the frame never answers.
 */
export function PreviewWell({ failAction, failSecondary = true, onError, onRendered, ref, ...frame }: PreviewWellProps) {
  const [attempt, setAttempt] = useState(0);
  const [phase, setPhase] = useState<Phase>("loading");
  const phaseNow = useRef(phase);
  phaseNow.current = phase;

  const settle = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    setPhase("loading");
    const t = setTimeout(() => { if (phaseNow.current === "loading") setPhase("stuck"); }, STUCK_MS);
    return () => { clearTimeout(t); clearTimeout(settle.current); };
  }, [attempt]);
  useEffect(() => {
    if (phaseNow.current === "failed" || phaseNow.current === "left") setPhase("loading");
  }, [frame.source]);
  useEffect(() => {
    const left = () => setPhase("left");
    addEventListener(FRAME_LEFT_EVENT, left);
    return () => removeEventListener(FRAME_LEFT_EVENT, left);
  }, []);

  const covered = phase !== "ready";
  return (
    <div className="relative size-full">
      <PreviewFrame
        key={attempt}
        ref={ref}
        {...frame}
        onError={(e) => {
          if (phaseNow.current === "loading" || phaseNow.current === "stuck") setPhase("failed");
          onError?.(e);
        }}
        onRendered={(ms) => {
          if (phaseNow.current === "loading" || phaseNow.current === "stuck") {
            clearTimeout(settle.current);
            settle.current = setTimeout(() => { if (phaseNow.current !== "failed") setPhase("ready"); }, SETTLE_MS);
          }
          onRendered?.(ms);
        }}
      />
      <div
        data-preview-state={phase}
        aria-hidden={!covered || undefined}
        className={cn(
          "absolute inset-0 bg-panel transition-opacity duration-(--dur-slow) ease-in-out",
          covered ? "opacity-100" : "pointer-events-none opacity-0",
        )}
      >
        {phase === "loading" || phase === "ready" ? <PageShape /> : phase === "failed" ? (
          <WellNotice title="This app didn't start" body="It hit an error while loading, so there's nothing to show yet.">
            {failAction}
            {failSecondary && <Button tone="ghost" size="sm" onClick={() => setPhase("ready")}>Show the app</Button>}
          </WellNotice>
        ) : phase === "left" ? (
          <WellNotice title="This app tried to leave the page" body="It opened another page in its own place, so it was stopped.">
            <Button tone="primary" size="sm" onClick={() => setAttempt((n) => n + 1)}>Reload</Button>
          </WellNotice>
        ) : (
          <WellNotice title="The preview didn't load" body="Check your connection, then try again.">
            <Button tone="primary" size="sm" onClick={() => setAttempt((n) => n + 1)}>Try again</Button>
          </WellNotice>
        )}
      </div>
    </div>
  );
}

function PageShape() {
  return (
    <div aria-busy="true" aria-label="Loading the preview" className="mx-auto w-full max-w-[640px] px-6 pt-12">
      {[44, 72, 100, 94, 60].map((w, i) => (
        <span
          key={i}
          className="block rounded-full bg-ink/[0.05]"
          style={{ width: `${w}%`, height: i === 0 ? 22 : 12, marginBottom: i === 0 ? 14 : i === 1 ? 32 : 12 }}
        />
      ))}
      <span className="mt-8 block h-24 rounded-[12px] bg-ink/[0.04]" />
    </div>
  );
}

function WellNotice({ title, body, children }: { title: string; body: string; children: ReactNode }) {
  return (
    <div role="alert" className="flex size-full flex-col items-center justify-center px-6 pb-[8%] text-center animate-fade-in">
      <h2 className="text-[15px] font-medium leading-[22px]">{title}</h2>
      <p className="mt-1 max-w-[340px] text-[13.5px] leading-5 text-ink-secondary">{body}</p>
      <div className="mt-4 flex flex-wrap items-center justify-center gap-2">{children}</div>
    </div>
  );
}
