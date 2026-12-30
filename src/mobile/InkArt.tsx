import { useId, type ReactNode } from "react";
import { MASCOT_INK } from "@/lib/mascot";

const INK = "var(--color-ink)";
const PAPER = "var(--color-menu)";
const tone = (percent: number) => `color-mix(in srgb, var(--color-ink) ${percent}%, transparent)`;
const DASH = "3.5 4";

function Drawing({ name, children }: { name: string; children: ReactNode }) {
  return (
    <svg data-ink-art={name} aria-hidden viewBox="0 0 168 88" width={168} height={88} fill="none" strokeLinecap="round" strokeLinejoin="round" className="pointer-events-none block shrink-0 select-none">
      {children}
    </svg>
  );
}

function Lens({ children }: { children: ReactNode }) {
  const clip = `lens-${useId().replace(/\W/g, "")}`;
  return (
    <>
      <clipPath id={clip}><circle cx="84" cy="43" r="30" /></clipPath>
      <path d="M108 67l13 13" stroke={INK} strokeWidth="9" />
      <path d="M113.5 72.5l7 7" stroke={PAPER} strokeOpacity=".45" strokeWidth="2" />
      <circle cx="84" cy="43" r="30" fill={MASCOT_INK.orange} />
      <g clipPath={`url(#${clip})`}>{children}</g>
      <circle cx="84" cy="43" r="30" stroke={INK} strokeWidth="3.5" />
    </>
  );
}

function Head({ x, y }: { x: number; y: number }) {
  return (
    <>
      <rect x={x} y={y} width="12" height="12" rx="4" fill={tone(26)} />
      <path d={`M${x + 4} ${y + 5}v2.5M${x + 8} ${y + 5}v2.5`} stroke={PAPER} strokeWidth="1.6" />
    </>
  );
}

/** A chat with one message gone: the lens finds its neighbours and the space between them. */
function MissingMessage() {
  return (
    <Drawing name="missing-message">
      <Head x={12} y={3} />
      <rect x="28" y="3" width="66" height="12" rx="6" fill={tone(12)} />
      <path d="M35 9h34" stroke={tone(38)} strokeWidth="2" />
      <rect x="92" y="20" width="64" height="12" rx="6" fill={tone(22)} />
      <path d="M121 26h27" stroke={tone(50)} strokeWidth="2" />
      <Head x={12} y={54} />
      <rect x="28" y="54" width="60" height="12" rx="6" fill={tone(12)} />
      <path d="M35 60h16" stroke={tone(38)} strokeWidth="2" />
      <Head x={12} y={71} />
      <rect x="28" y="71" width="48" height="12" rx="6" fill={tone(12)} />
      <path d="M35 77h30" stroke={tone(38)} strokeWidth="2" />
      <Lens>
        <rect x="68" y="6" width="80" height="21.5" rx="10.5" fill={PAPER} />
        <path d="M82 20.5h40" stroke={tone(60)} strokeWidth="3" />
        <rect x="63" y="34" width="42" height="18" rx="9" stroke="#fff" strokeWidth="2.2" strokeDasharray="3.6 4.15" />
        <rect x="30" y="58.5" width="65" height="21.5" rx="10.5" fill={PAPER} />
        <path d="M50 65.5h34" stroke={tone(60)} strokeWidth="3" />
      </Lens>
    </Drawing>
  );
}

function AppRow({ y, width }: { y: number; width: number }) {
  return (
    <>
      <rect x="14" y={y} width="12" height="12" rx="3.5" fill={tone(26)} />
      <path d={`M33 ${y + 3}h${width}`} stroke={tone(38)} strokeWidth="2.5" />
      <path d={`M33 ${y + 9}h${width * 1.5}`} stroke={tone(16)} strokeWidth="2.5" />
    </>
  );
}

/** The app list with one app gone: the same lens, over tiles instead of messages. */
function MissingApp() {
  return (
    <Drawing name="missing-app">
      <AppRow y={3} width={46} />
      <AppRow y={20} width={76} />
      <AppRow y={54} width={64} />
      <AppRow y={71} width={38} />
      <Lens>
        <rect x="62" y="6" width="20" height="20" rx="6" fill={PAPER} />
        <path d="M89 20h30" stroke={PAPER} strokeWidth="3.5" />
        <rect x="62" y="33" width="20" height="20" rx="6" stroke="#fff" strokeWidth="2.2" strokeDasharray={DASH} />
        <path d="M89.5 38.5h18.5M89.5 47h11" stroke="#fff" strokeWidth="2.2" strokeDasharray={DASH} />
        <rect x="62" y="60" width="20" height="20" rx="6" fill={PAPER} />
        <path d="M89 65h30" stroke={PAPER} strokeWidth="3.5" />
      </Lens>
    </Drawing>
  );
}

/** Two apps on one cord, pins lined up with their slots and a little short of them. */
function AppsApart() {
  const under = "M30 27H22C10 27 6 38 6 49c0 18 12 30 30 30h26c16 0 34-5 34-16.5C96 56 90.5 52 84 52";
  const over = "M84 52C77.5 52 72 56 72 62.5 72 74 90 79 106 79h26c18 0 30-12 30-30 0-11-4-22-16-22h-8";
  return (
    <Drawing name="apps-apart">
      <path d={under} stroke={INK} strokeWidth="6.5" strokeLinecap="butt" />
      <path d={under} stroke={PAPER} strokeWidth="2.5" />
      <path d={over} stroke={INK} strokeWidth="6.5" strokeLinecap="butt" />
      <path d={over} stroke={PAPER} strokeWidth="2.5" />
      <path d="M88 18.5h9M88 35.5h9" stroke={tone(45)} strokeWidth="2" strokeDasharray="1 4" />
      <path d="M71 15.5h13a3 3 0 0 1 0 6H71zM71 32.5h13a3 3 0 0 1 0 6H71z" fill={PAPER} stroke={INK} strokeWidth="2" />
      <rect x="27" y="4" width="46" height="46" rx="13" fill={MASCOT_INK.pink} stroke={INK} strokeWidth="2.5" />
      <rect x="38" y="18.5" width="24" height="17" rx="4" stroke="#fff" strokeWidth="2.5" />
      <path d="M39.5 21l8.5 7a3 3 0 0 0 4 0l8.5-7" stroke="#fff" strokeWidth="2.5" />
      <rect x="99" y="4" width="46" height="46" rx="13" fill={PAPER} stroke={INK} strokeWidth="2.5" />
      <path d="M99 15.5h9a3 3 0 0 1 0 6h-9zM99 32.5h9a3 3 0 0 1 0 6h-9z" fill={INK} />
      <rect x="116" y="18" width="19" height="19" rx="4.5" stroke={INK} strokeWidth="2.5" />
      <path d="M116.5 24.5h18M121.5 15.5v4M129.5 15.5v4" stroke={INK} strokeWidth="2.5" />
      <path d="M126 31h3.5" stroke={INK} strokeWidth="3" />
    </Drawing>
  );
}

const INK_ART = { "missing-message": MissingMessage, "missing-app": MissingApp, "apps-apart": AppsApart } as const;
export type InkArtName = keyof typeof INK_ART;

/** One small ink drawing for an empty phone screen: decorative, still, and painted from the theme's own ink and paper. */
export function InkArt({ name }: { name: InkArtName }) {
  const Art = INK_ART[name];
  return <Art />;
}
