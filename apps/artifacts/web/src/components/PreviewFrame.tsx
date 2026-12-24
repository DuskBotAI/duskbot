// An app artifact in the two-layer sandbox: the shim on the user-content origin, the artifact in an opaque frame inside
// it, every capability answered by bridge-host. The frame is made once per user-content host; a new source, title,
// user or set of capabilities goes over the port, and a theme change is an event.
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";

import type { CapName, ShimNote } from "../../../../../shared/artifacts-bridge.ts";
import type { PreviewFrameProps as SeamProps } from "../seams";
import { mountArtifactFrame, usercontentFromPage, type ArtifactFrame, type ArtifactFrameOptions, type UsercontentTarget } from "../lib/bridge-host";

export interface PreviewFrameHandle {
  enterFullscreen(): Promise<void>;
  exitFullscreen(): Promise<void>;
}

export interface PreviewFrameProps extends SeamProps {
  /** Granted capabilities; db, room and sample answer `unavailable` until they ship. */
  caps?: CapName[];
  usercontent?: UsercontentTarget;
  onBackground?: (color: string) => void;
  onRendered?: (ms: number) => void;
  onFullscreenChange?: (fullscreen: boolean) => void;
  confirmDownload?: ArtifactFrameOptions["confirmDownload"];
  confirmLink?: ArtifactFrameOptions["confirmLink"];
  notice?: ArtifactFrameOptions["notice"];
  className?: string;
  ref?: Ref<PreviewFrameHandle>;
}

const DEFAULT_CAPS: CapName[] = ["downloads", "links", "user"];

export function PreviewFrame(props: PreviewFrameProps) {
  const { source, format, title, theme, user, caps = DEFAULT_CAPS, usercontent, className, ref } = props;
  const box = useRef<HTMLDivElement>(null);
  const frame = useRef<ArtifactFrame | null>(null);
  const latest = useRef(props);
  latest.current = props;
  const [background, setBackground] = useState<string | undefined>(undefined);
  const target = usercontent ?? null;
  const targetKey = target ? `${target.mode} ${target.origin}` : "page";
  const capsKey = caps.join(",");
  const userKey = JSON.stringify(user);

  useEffect(() => {
    const container = box.current;
    if (!container) return;
    const current = latest.current;
    const onNote = (note: ShimNote) => {
      const handlers = latest.current;
      if (note.t === "error") handlers.onError?.({ message: note.message, ...(note.line !== undefined ? { line: note.line } : {}) });
      else if (note.t === "size") handlers.onSize?.(note.height);
      else if (note.t === "bg") { setBackground(note.color); handlers.onBackground?.(note.color); }
      else if (note.t === "rendered") handlers.onRendered?.(note.ms);
    };
    const mounted = mountArtifactFrame({
      container,
      usercontent: target ?? usercontentFromPage(container.ownerDocument),
      load: { format: current.format, source: current.source, title: current.title, theme: current.theme, caps: current.caps ?? DEFAULT_CAPS, user: current.user },
      onNote,
      ...(current.confirmDownload ? { confirmDownload: (ask) => latest.current.confirmDownload!(ask) } : {}),
      ...(current.confirmLink ? { confirmLink: (url) => latest.current.confirmLink!(url) } : {}),
      ...(current.notice ? { notice: (shown) => latest.current.notice!(shown) } : {}),
    });
    frame.current = mounted;
    return () => {
      mounted.destroy();
      frame.current = null;
    };
  }, [targetKey]);

  useEffect(() => {
    frame.current?.reload({ format, source, title, theme: latest.current.theme, caps: latest.current.caps ?? DEFAULT_CAPS, user: latest.current.user });
  }, [source, format, title, userKey, capsKey]);

  useEffect(() => {
    frame.current?.setTheme(theme);
  }, [theme]);

  useEffect(() => {
    const container = box.current;
    if (!container) return;
    const onChange = () => latest.current.onFullscreenChange?.(container.ownerDocument.fullscreenElement === container);
    container.addEventListener("fullscreenchange", onChange);
    return () => container.removeEventListener("fullscreenchange", onChange);
  }, []);

  useImperativeHandle(ref, () => ({
    async enterFullscreen() {
      const container = box.current;
      if (container && container.ownerDocument.fullscreenElement !== container) await container.requestFullscreen();
    },
    async exitFullscreen() {
      const container = box.current;
      if (container && container.ownerDocument.fullscreenElement === container) await container.ownerDocument.exitFullscreen();
    },
  }), []);

  return <div ref={box} className={className ?? "size-full"} style={background ? { background } : undefined} />;
}
