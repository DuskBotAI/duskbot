import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Check, Code2, Copy, X } from "lucide-react";

import { copyText } from "../lib/copy";
import { closePanel, openPanelBrowser, panelMode } from "../lib/panel";
import { navigate } from "../lib/router";
import { toast } from "../lib/toast";
import { Button, IconButton, cn, type MenuEntry } from "./ui";

const COPIED_MS = 1600;

/** The panel's leading close button; it takes focus when nothing else has it, so the keyboard starts in the panel. */
export function PanelClose({ className }: { className?: string }) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const active = ref.current?.ownerDocument.activeElement;
    if (active && active !== ref.current?.ownerDocument.body) return;
    ref.current?.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
  }, []);
  return <IconButton ref={ref} label="Close" onClick={closePanel} className={className}><X size={17} aria-hidden="true" /></IconButton>;
}

/** The panel's way out to the full page, in the person's own browser, signed in; the full page has no use for it. */
export function OpenInBrowser({ className }: { className?: string }) {
  return <IconButton label="Open in browser" onClick={openPanelBrowser} className={className}><ArrowUpRight size={16} aria-hidden="true" /></IconButton>;
}

/** What the panel's bar keeps in More instead of on the bar: the code of an app, and Copy. */
export function panelBarMenu({ isApp, code, onCode, read }: { isApp: boolean; code: boolean; onCode: (on: boolean) => void; read: () => string | Promise<string> }): MenuEntry[] {
  const copy = async () => { toast((await copyText(await read())) ? "Copied" : "Couldn't copy"); };
  return [
    ...(isApp ? [{ key: "code", label: "View code", icon: <Code2 size={15} />, checked: code, onSelect: () => onCode(!code) }] : []),
    { key: "copy", label: "Copy", icon: <Copy size={15} />, onSelect: () => void copy() },
    "divider",
  ];
}

/** Copies what `read` returns and shows a check for a moment; the label names what is copied. */
export function CopyButton({ label, read, className }: { label: string; read: () => string | Promise<string>; className?: string }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const copy = async () => {
    if (!(await copyText(await read()))) { toast("Couldn't copy"); return; }
    setCopied(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), COPIED_MS);
  };
  return (
    <IconButton label={copied ? "Copied" : label} onClick={() => void copy()} className={className}>
      <span data-copy-state={copied ? "done" : "idle"} className="icon-swap" data-state={copied ? "b" : "a"}>
        <Copy size={15} aria-hidden="true" className="icon-swap-icon" data-icon="a" />
        <Check size={16} aria-hidden="true" className="icon-swap-icon" data-icon="b" />
      </span>
      <span className="sr-only" aria-live="polite">{copied ? "Copied" : ""}</span>
    </IconButton>
  );
}

/** The way out of a page with nothing to show: back to the list on the site, closing the panel inside the app. */
export function LeaveButton() {
  return panelMode
    ? <Button tone="primary" onClick={closePanel}>Close</Button>
    : <Button tone="primary" onClick={() => navigate("/")}>Go to your artifacts</Button>;
}

export function PanelCorner({ className }: { className?: string }) {
  if (!panelMode) return null;
  return <div className={cn("no-print fixed start-2 top-2 z-30", className)}><PanelClose /></div>;
}
