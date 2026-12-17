import { useEffect, useId, useLayoutEffect, useRef, useState, type ComponentPropsWithRef, type ReactNode, type RefObject } from "react";
import { Check, ChevronDown } from "lucide-react";

import { initials } from "../lib/format";

export const cn = (...parts: Array<string | false | null | undefined>) => parts.filter(Boolean).join(" ");

type Tone = "primary" | "quiet" | "ghost" | "danger";

const TONES: Record<Tone, string> = {
  primary: "bg-ink text-app hover:bg-ink/[0.885] disabled:bg-ink/[0.13] disabled:text-ink/30",
  quiet: "bg-ink/[0.06] text-ink hover:bg-ink/[0.1] disabled:text-ink/40",
  ghost: "text-ink-secondary hover:bg-ink/[0.06] hover:text-ink disabled:text-ink/30",
  danger: "bg-danger text-white hover:bg-danger/90 disabled:opacity-50",
};

export function buttonClass(tone: Tone = "quiet", size: "sm" | "md" = "md", className?: string) {
  return cn(
    "inline-flex shrink-0 select-none items-center justify-center gap-1.5 whitespace-nowrap rounded-full font-medium transition-[background-color,color,transform] duration-(--dur-quick) ease-out active:scale-[0.96] disabled:active:scale-100",
    size === "sm" ? "h-8 px-3 text-[13px]" : "h-9 px-4 text-[14px]",
    TONES[tone],
    className,
  );
}

export function Button({ tone = "quiet", size = "md", className, children, ...rest }: ComponentPropsWithRef<"button"> & { tone?: Tone; size?: "sm" | "md" }) {
  return <button type="button" {...rest} className={buttonClass(tone, size, className)}>{children}</button>;
}

export function IconButton({ label, className, children, active, ...rest }: ComponentPropsWithRef<"button"> & { label: string; active?: boolean }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      {...rest}
      className={cn(
        "relative inline-flex size-8 shrink-0 items-center justify-center rounded-full text-ink-secondary transition-[background-color,color,transform] duration-(--dur-quick) ease-out hover:bg-ink/[0.06] hover:text-ink active:scale-[0.96] disabled:opacity-40",
        "touch:after:absolute touch:after:inset-[-6px] touch:after:content-['']",
        active && "bg-ink/[0.06] text-ink",
        className,
      )}
    >
      {children}
    </button>
  );
}

export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded-[5px] bg-ink/[0.07] px-1 font-sans text-[11px] font-medium text-ink-tertiary">{children}</kbd>;
}

const HUES = ["#d9653b", "#2f8f5b", "#3f6fd1", "#a6508f", "#b0861f", "#2b8a92"];
export const hueFor = (key: string) => HUES[[...key].reduce((s, c) => s + c.charCodeAt(0), 0) % HUES.length];

export function Avatar({ name, src, size = 24, ring, className }: { name: string; src?: string; size?: number; ring?: string; className?: string }) {
  const [broken, setBroken] = useState<string | null>(null);
  const photo = src && src !== broken ? src : null;
  return (
    <span
      className={cn("relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full font-medium text-white", className)}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.4), background: hueFor(name), boxShadow: ring ? `0 0 0 2px var(--color-app), 0 0 0 3.5px ${ring}` : undefined }}
      aria-hidden="true"
    >
      {photo ? <img src={photo} alt="" onError={() => setBroken(photo)} className="size-full object-cover" /> : initials(name)}
    </span>
  );
}

/** Keeps a closing overlay mounted for its exit, then lets it go. */
export function usePresenceState(open: boolean, exitMs = 150) {
  const [mounted, setMounted] = useState(open);
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    if (open) { setMounted(true); setLeaving(false); return; }
    if (!mounted) return;
    setLeaving(true);
    const t = setTimeout(() => { setMounted(false); setLeaving(false); }, exitMs);
    return () => clearTimeout(t);
  }, [open]);
  return { mounted, leaving };
}

export function useDismiss(open: boolean, close: () => void, refs: Array<RefObject<HTMLElement | null>>) {
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (refs.some((r) => r.current?.contains(e.target as Node))) return;
      close();
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); close(); } };
    document.addEventListener("pointerdown", onDown, true);
    document.addEventListener("keydown", onKey, true);
    return () => { document.removeEventListener("pointerdown", onDown, true); document.removeEventListener("keydown", onKey, true); };
  }, [open]);
}

export interface MenuItem {
  key: string;
  label: string;
  icon?: ReactNode;
  hint?: string;
  checked?: boolean;
  danger?: boolean;
  disabled?: boolean;
  onSelect: () => void;
}
export type MenuEntry = MenuItem | "divider";

function moveFocus(list: HTMLElement | null, dir: 1 | -1 | "first" | "last") {
  const items = [...(list?.querySelectorAll<HTMLElement>("[role^=menuitem]:not([aria-disabled=true])") ?? [])];
  if (!items.length) return;
  const at = items.indexOf(document.activeElement as HTMLElement);
  const next = dir === "first" ? 0 : dir === "last" ? items.length - 1 : (at + dir + items.length) % items.length;
  items[next].focus();
}

export function MenuList({ items, onPick, label, radio }: { items: MenuEntry[]; onPick: () => void; label: string; radio?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const checked = ref.current?.querySelector<HTMLElement>("[aria-checked=true]");
    if (checked) checked.focus();
    else moveFocus(ref.current, "first");
  }, []);
  return (
    <div
      ref={ref}
      role="menu"
      aria-label={label}
      onKeyDown={(e) => {
        if (e.key === "ArrowDown") { e.preventDefault(); moveFocus(ref.current, 1); }
        else if (e.key === "ArrowUp") { e.preventDefault(); moveFocus(ref.current, -1); }
        else if (e.key === "Home") { e.preventDefault(); moveFocus(ref.current, "first"); }
        else if (e.key === "End") { e.preventDefault(); moveFocus(ref.current, "last"); }
        else if (e.key === "Tab") onPick();
      }}
      className="flex flex-col p-1"
    >
      {items.map((item, i) => item === "divider" ? <div key={`d${i}`} role="separator" className="mx-2 my-1 h-px bg-edge" /> : (
        <button
          key={item.key}
          type="button"
          role={radio ? "menuitemradio" : "menuitem"}
          aria-checked={radio ? !!item.checked : undefined}
          aria-disabled={item.disabled || undefined}
          tabIndex={-1}
          onClick={() => { if (item.disabled) return; onPick(); item.onSelect(); }}
          className={cn(
            "flex h-9 w-full items-center gap-2.5 rounded-[10px] px-2.5 text-start text-[14px] outline-none transition-colors duration-(--dur-quick)",
            "hover:bg-menu-hover focus-visible:bg-menu-hover",
            item.danger ? "text-danger" : "text-ink",
            item.disabled && "pointer-events-none opacity-40",
          )}
        >
          {item.icon && <span className={cn("flex size-4 items-center justify-center", item.danger ? "text-danger" : "text-ink-secondary")}>{item.icon}</span>}
          <span className="min-w-0 flex-1 truncate">{item.label}</span>
          {item.hint && <span className="text-[12px] text-ink-tertiary">{item.hint}</span>}
          {radio && <Check size={15} className={cn("text-ink", !item.checked && "invisible")} aria-hidden="true" />}
        </button>
      ))}
    </div>
  );
}

export function Popover({ open, onClose, anchor, children, align = "end", width, className, place = "below" }: {
  open: boolean; onClose: () => void; anchor: RefObject<HTMLElement | null>; children: ReactNode; align?: "start" | "end"; width?: number; className?: string; place?: "below" | "above";
}) {
  const panel = useRef<HTMLDivElement>(null);
  const { mounted, leaving } = usePresenceState(open);
  useDismiss(open, () => { onClose(); anchor.current?.focus(); }, [panel, anchor]);
  if (!mounted) return null;
  return (
    <div
      ref={panel}
      style={{ width, transformOrigin: `${place === "below" ? "top" : "bottom"} ${align === "end" ? "right" : "left"}` }}
      className={cn(
        "pop-surface absolute z-40 max-w-[calc(100vw-24px)] rounded-[14px]",
        place === "below" ? "top-full mt-1.5" : "bottom-full mb-1.5",
        align === "end" ? "end-0" : "start-0",
        leaving ? "animate-pop-out pointer-events-none" : "animate-pop-in",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function Menu({ label, trigger, items, align = "end", width = 232, radio }: {
  label: string; trigger: (props: { ref: RefObject<HTMLButtonElement | null>; open: boolean; toggle: () => void; "aria-haspopup": "menu"; "aria-expanded": boolean }) => ReactNode;
  items: MenuEntry[]; align?: "start" | "end"; width?: number; radio?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLButtonElement>(null);
  return (
    <div className="relative inline-flex">
      {trigger({ ref, open, toggle: () => setOpen((o) => !o), "aria-haspopup": "menu", "aria-expanded": open })}
      <Popover open={open} onClose={() => setOpen(false)} anchor={ref} align={align} width={width}>
        <MenuList items={items} label={label} radio={radio} onPick={() => { setOpen(false); ref.current?.focus(); }} />
      </Popover>
    </div>
  );
}

/** A select drawn as a quiet button with a menu, never the browser's own chrome. */
export function Select<T extends string>({ value, options, onChange, label, className, disabled, align = "end", extra, plain }: {
  plain?: boolean; value: T; options: Array<{ value: T; label: string; icon?: ReactNode; hint?: string }>; onChange: (v: T) => void; label: string; className?: string; disabled?: boolean; align?: "start" | "end"; extra?: MenuEntry[];
}) {
  const current = options.find((o) => o.value === value);
  return (
    <Menu
      label={label}
      align={align}
      radio
      width={216}
      items={[...options.map((o) => ({ key: o.value, label: o.label, icon: o.icon, hint: o.hint, checked: o.value === value, onSelect: () => onChange(o.value) })), ...(extra ?? [])]}
      trigger={({ ref, toggle, ...aria }) => (
        <button
          ref={ref}
          type="button"
          aria-label={`${label}: ${current?.label ?? ""}`}
          disabled={disabled}
          onClick={toggle}
          {...aria}
          className={cn("inline-flex h-8 items-center gap-1 rounded-full ps-3 pe-2 text-[13px] text-ink-secondary transition-colors duration-(--dur-quick) hover:bg-ink/[0.06] hover:text-ink disabled:pointer-events-none disabled:opacity-50", className)}
        >
          {!plain && current?.icon}
          <span className="whitespace-nowrap">{current?.label}</span>
          <ChevronDown size={14} aria-hidden="true" />
        </button>
      )}
    />
  );
}

export function Dialog({ open, onClose, label, children, width = 460, className }: { open: boolean; onClose: () => void; label: string; children: ReactNode; width?: number; className?: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const { mounted, leaving } = usePresenceState(open, 150);
  const titleId = useId();
  useEffect(() => {
    const el = ref.current;
    if (!el || !mounted) return;
    if (!el.open) el.showModal?.();
    el.querySelector<HTMLElement>("[data-autofocus]")?.focus();
  }, [mounted]);
  if (!mounted) return null;
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onPointerDown={(e) => { if (e.target === ref.current) onClose(); }}
      style={{ width: `min(${width}px, calc(100vw - 24px))` }}
      className={cn("m-auto max-h-[calc(100dvh-48px)] overflow-visible bg-transparent p-0 backdrop:bg-transparent", leaving ? "animate-modal-out" : "animate-modal-in", className)}
    >
      <span id={titleId} className="sr-only">{label}</span>
      {children}
    </dialog>
  );
}

export function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: Array<{ value: T; label: string; icon?: ReactNode }>; onChange: (v: T) => void; label: string }) {
  const at = Math.max(0, options.findIndex((o) => o.value === value));
  return (
    <div role="radiogroup" aria-label={label} className="relative inline-grid h-8 rounded-full bg-ink/[0.06] p-0.5" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      <span
        aria-hidden="true"
        className="absolute inset-y-0.5 start-0.5 rounded-full bg-sheet shadow-[0_1px_2px_rgb(0_0_0/0.08)] transition-transform duration-(--dur-fast) ease-(--ease-out-soft) motion-reduce:transition-none dark:bg-raised-hover"
        style={{ width: `calc((100% - 4px) / ${options.length})`, transform: `translateX(${at * 100}%)` }}
      />
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          onClick={() => onChange(o.value)}
          onKeyDown={(e) => {
            if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
            e.preventDefault();
            const next = options[(at + (e.key === "ArrowRight" ? 1 : -1) + options.length) % options.length];
            onChange(next.value);
            (e.currentTarget.parentElement?.querySelectorAll("button")[options.indexOf(next)] as HTMLButtonElement | undefined)?.focus();
          }}
          tabIndex={o.value === value ? 0 : -1}
          className={cn("relative z-10 inline-flex items-center justify-center gap-1.5 rounded-full px-3 text-[13px] font-medium transition-colors duration-(--dur-quick)", o.value === value ? "text-ink" : "text-ink-secondary hover:text-ink")}
        >
          {o.icon}{o.label}
        </button>
      ))}
    </div>
  );
}

export function DuskMark({ size = 22 }: { size?: number }) {
  return <img src="/favicon.svg" alt="" width={size} height={size} className="shrink-0 rounded-[5px]" style={{ width: size, height: size }} />;
}

export function Spinner({ size = 14 }: { size?: number }) {
  return <span aria-hidden="true" className="inline-block animate-spin rounded-full border-[1.5px] border-current border-t-transparent opacity-70" style={{ width: size, height: size }} />;
}
