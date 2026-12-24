import { useEffect, useState } from "react";

type Toast = { id: number; text: string; leaving?: boolean };
let next = 1;
let toasts: Toast[] = [];
const listeners = new Set<(t: Toast[]) => void>();
const emit = () => { for (const fn of listeners) fn(toasts); };

export function toast(text: string) {
  const id = next++;
  toasts = [...toasts.slice(-2), { id, text }];
  emit();
  setTimeout(() => { toasts = toasts.map((t) => (t.id === id ? { ...t, leaving: true } : t)); emit(); }, 2600);
  setTimeout(() => { toasts = toasts.filter((t) => t.id !== id); emit(); }, 2850);
}

export function Toasts() {
  const [list, setList] = useState(toasts);
  useEffect(() => { listeners.add(setList); return () => { listeners.delete(setList); }; }, []);
  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex flex-col items-center gap-2 px-4">
      {list.map((t) => (
        <div key={t.id} className={`rounded-full bg-ink px-4 py-2 text-[13px] leading-5 text-app ${t.leaving ? "animate-fade-out" : "animate-rise-in"}`}>{t.text}</div>
      ))}
    </div>
  );
}
