import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import "@fontsource-variable/inter";

export const DOC_EDITOR_CSS = String.raw`
.de-root {
  --de-ink: #171717;
  --de-ink-2: #525252;
  --de-ink-3: #737373;
  --de-rule: rgb(0 0 0 / 0.08);
  --de-fill: rgb(0 0 0 / 0.04);
  --de-fill-2: rgb(0 0 0 / 0.07);
  --de-code: #f6f6f5;
  --de-accent: var(--color-accent, #1084fe);
  --de-menu: #ffffff;
  --de-menu-edge: 0 0 0 1px rgb(0 0 0 / 0.06), 0 2px 4px -1px rgb(0 0 0 / 0.06), 0 16px 40px -12px rgb(0 0 0 / 0.16);
  --de-dock: color-mix(in oklab, var(--color-app, #ffffff), black 3.5%);
  --de-ease: cubic-bezier(0.22, 1, 0.36, 1);
  --de-quick: 150ms;
  --de-fast: 250ms;
  --de-reveal: 400ms;
  --de-slow-x: 500ms;
  --de-press: 160ms;
  --de-roll-t: 220ms;
  --de-sans: "Geist Variable", -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif;
  --de-read: "Inter Variable", -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif;
  --de-mono: "Geist Mono Variable", "SF Mono", SFMono-Regular, ui-monospace, Menlo, monospace;
  --de-tone-note: rgb(0 0 0 / 0.045);
  --de-tone-tip: #e9f6ee;
  --de-tone-important: color-mix(in oklab, var(--de-accent) 10%, white);
  --de-tone-warning: #fbf2df;
  --de-tone-caution: #fbe9e9;
  --de-ground: var(--color-app, #ffffff);
  position: relative;
  color-scheme: light;
  color: var(--de-ink);
  font-family: var(--de-sans);
}
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) .de-root { color-scheme: dark; }
}
:root[data-theme="dark"] .de-root { color-scheme: dark; }
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) .de-root {
    --de-ink: #ededed; --de-ink-2: #b4b4b4; --de-ink-3: #8f8f8f;
    --de-rule: rgb(255 255 255 / 0.1); --de-fill: rgb(255 255 255 / 0.06); --de-fill-2: rgb(255 255 255 / 0.1);
    --de-code: #1b1b1b; --de-menu: #1f1f1f;
    --de-menu-edge: 0 0 0 1px rgb(255 255 255 / 0.08), 0 16px 40px -12px rgb(0 0 0 / 0.6);
    --de-dock: color-mix(in oklab, var(--color-app, #141414), white 6%);
    --de-tone-note: rgb(255 255 255 / 0.06); --de-tone-tip: #15291d; --de-tone-important: color-mix(in oklab, var(--de-accent) 18%, #141414);
    --de-tone-warning: #2c2414; --de-tone-caution: #2e1818; --de-ground: var(--color-app, #141414);
  }
}
:root[data-theme="dark"] .de-root {
  --de-ink: #ededed; --de-ink-2: #b4b4b4; --de-ink-3: #8f8f8f;
  --de-rule: rgb(255 255 255 / 0.1); --de-fill: rgb(255 255 255 / 0.06); --de-fill-2: rgb(255 255 255 / 0.1);
  --de-code: #1b1b1b; --de-menu: #1f1f1f;
  --de-menu-edge: 0 0 0 1px rgb(255 255 255 / 0.08), 0 16px 40px -12px rgb(0 0 0 / 0.6);
  --de-dock: color-mix(in oklab, var(--color-app, #141414), white 6%);
  --de-tone-note: rgb(255 255 255 / 0.06); --de-tone-tip: #15291d; --de-tone-important: color-mix(in oklab, var(--de-accent) 18%, #141414);
  --de-tone-warning: #2c2414; --de-tone-caution: #2e1818; --de-ground: var(--color-app, #141414);
}

.de-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 720px) minmax(0, 1fr);
  column-gap: 32px;
  padding: 0 24px;
}
.de-column { grid-column: 2; min-width: 0; position: relative; }
.de-rail { grid-column: 3; display: none; }
@media (min-width: 1280px) { .de-rail { display: block; } }
@media (max-width: 640px) { .de-layout { padding: 0 16px; column-gap: 0; } }

.de-dock {
  position: sticky; top: 12px; z-index: 5;
  display: flex; align-items: center; gap: 2px;
  width: max-content; max-width: min(calc(100vw - 32px), 1040px); margin: 12px 0 0 50%; translate: -50% 0;
  padding: 4px; border-radius: 14px;
  background: var(--de-dock);
  box-shadow: 0 -12px 0 0 var(--de-ground);
  overflow-x: auto; scrollbar-width: none;
}
.de-dock::-webkit-scrollbar { display: none; }
.de-gap { width: 8px; flex: none; }
.de-btn {
  display: inline-flex; align-items: center; justify-content: center; gap: 4px;
  flex: none; height: 32px; min-width: 32px; padding: 0 8px; border: 0; border-radius: 10px;
  background: transparent; color: var(--de-ink-2); font: 500 13px/1 var(--de-sans);
  cursor: pointer; transition: background-color var(--de-quick) var(--de-ease), color var(--de-quick) var(--de-ease), scale var(--de-press) var(--de-ease);
}
.de-btn svg { width: 16px; height: 16px; stroke-width: 1.75; }
@media (hover: hover) { .de-btn:hover { background: var(--de-fill-2); color: var(--de-ink); } }
.de-btn:active { scale: 0.96; }
.de-btn[aria-pressed="true"] { background: var(--de-menu); color: var(--de-ink); }
.de-btn:disabled { opacity: 0.4; cursor: default; }
.de-btn:focus-visible { outline: 2px solid var(--color-focus, #767676); outline-offset: 1px; }
.de-btn-wide { padding: 0 8px 0 10px; min-width: 104px; justify-content: space-between; }
.de-more, .de-m0, .de-m1, .de-m2 { display: none; }
@media (max-width: 859px) {
  .de-dock .de-t2 { display: none; }
  .de-more { display: block; }
  .de-m2 { display: flex; }
}
@media (max-width: 559px) {
  .de-dock .de-t1 { display: none; }
  .de-m1 { display: flex; }
}
@media (max-width: 479px) {
  .de-dock .de-t0 { display: none; }
  .de-m0 { display: flex; }
}

.de-menu {
  z-index: 30; min-width: 220px; max-height: 340px; overflow-y: auto; padding: 4px;
  border-radius: 14px; background: var(--de-menu); box-shadow: var(--de-menu-edge);
  transform-origin: var(--de-origin, top left);
  animation: de-menu-in var(--de-fast) var(--de-ease);
}
.de-menu[data-closing] { animation: de-menu-out var(--de-quick) var(--de-ease) forwards; }
@keyframes de-menu-in { from { opacity: 0; scale: 0.97; } }
@keyframes de-menu-out { to { opacity: 0; scale: 0.99; } }
.de-menu-label { padding: 8px 10px 4px; font: 500 12px/16px var(--de-sans); color: var(--de-ink-3); }
.de-item {
  display: flex; align-items: center; gap: 10px; width: 100%; padding: 6px 10px; border: 0; border-radius: 10px;
  background: transparent; color: var(--de-ink); font: 400 14px/20px var(--de-sans); text-align: left; cursor: pointer;
}
.de-item svg { width: 16px; height: 16px; stroke-width: 1.75; color: var(--de-ink-2); flex: none; }
.de-item[data-active="true"] { background: color-mix(in oklab, var(--de-accent) 12%, transparent); }
.de-item-hint { margin-left: auto; font: 400 12px/16px var(--de-mono); color: var(--de-ink-3); }
.de-empty { padding: 8px 10px; font: 400 13px/18px var(--de-sans); color: var(--de-ink-3); }

.de-bubble {
  display: flex; align-items: center; gap: 2px; padding: 4px; border-radius: 12px;
  background: var(--de-menu); box-shadow: var(--de-menu-edge);
  animation: de-menu-in var(--de-fast) var(--de-ease);
}
.de-bubble .de-btn { height: 30px; min-width: 30px; border-radius: 8px; }
.de-link-input {
  width: 240px; height: 30px; padding: 0 8px; border: 0; border-radius: 8px; outline: none;
  background: var(--de-fill); color: var(--de-ink); font: 400 13px/1 var(--de-sans);
}
.de-link-input:focus { box-shadow: 0 0 0 1px var(--de-accent), 0 0 0 3px color-mix(in oklab, var(--de-accent) 20%, transparent); }

.de-page { padding: 48px 0 120px; opacity: 0; transition: opacity var(--de-reveal) ease-in-out; }
.de-page[data-ready="true"] { opacity: 1; }
.de-shape { position: absolute; inset: 48px 0 auto; pointer-events: none; transition: opacity var(--de-reveal) ease-in-out; }
.de-shape[data-gone] { opacity: 0; }
.de-shape span { display: block; height: 12px; margin-bottom: 16px; border-radius: 999px; background: var(--de-fill); }
.de-shape span:first-child { height: 26px; margin-bottom: 32px; background: var(--de-fill-2); }
.de-shape i { display: block; height: 24px; }
.de-shape-notice { position: absolute; inset: 0 0 auto; margin-top: 96px; animation: de-menu-in var(--de-fast) var(--de-ease); }

.de-doc { outline: none; font: 400 16.5px/1.7 var(--de-read); color: var(--de-ink); font-feature-settings: "cv11", "ss01"; caret-color: var(--de-accent); }
.de-doc > * + * { margin-top: 0.85em; }
.de-doc p { margin: 0; }
.de-doc p + p { margin-top: 0.7em; }
.de-doc h1, .de-doc h2, .de-doc h3 { scroll-margin-top: 88px; font-family: var(--de-sans); font-weight: 500; color: var(--de-ink); margin: 0; text-wrap: balance; }
.de-doc h1 { font-size: 30px; line-height: 36px; letter-spacing: -0.025em; }
.de-doc h2 { font-size: 21px; line-height: 28px; letter-spacing: -0.015em; margin-top: 1.6em; }
.de-doc h3 { font-size: 17px; line-height: 24px; letter-spacing: -0.01em; margin-top: 1.4em; }
.de-doc > h1:first-child, .de-doc > h2:first-child, .de-doc > h3:first-child { margin-top: 0; }
.de-doc h1 + *, .de-doc h2 + *, .de-doc h3 + * { margin-top: 0.5em; }
.de-doc a { color: var(--de-accent); text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 3px; text-decoration-color: color-mix(in oklab, var(--de-accent) 45%, transparent); }
.de-doc strong { font-weight: 600; }
.de-doc mark { background: #fdeba0; color: inherit; border-radius: 3px; padding: 0 2px; box-decoration-break: clone; }
:root[data-theme="dark"] .de-doc mark { background: #5c4a0e; }
@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) .de-doc mark { background: #5c4a0e; } }
.de-doc code { font: 400 0.86em/1 var(--de-mono); background: var(--de-fill-2); border-radius: 5px; padding: 0.15em 0.35em; }
.de-doc pre { margin: 0; padding: 14px 16px; border-radius: 12px; background: var(--de-code); overflow-x: auto; tab-size: 2; }
.de-doc pre code { font: 400 13.5px/1.65 var(--de-mono); background: none; padding: 0; border-radius: 0; color: var(--de-ink); }
.de-doc blockquote { margin-left: 0; padding-left: 18px; color: var(--de-ink-2); background: linear-gradient(var(--de-fill-2), var(--de-fill-2)) left / 3px 100% no-repeat; }
.de-doc ul, .de-doc ol { padding-left: 1.5em; margin-bottom: 0; }
.de-doc li + li { margin-top: 0.25em; }
.de-doc li > p + * { margin-top: 0.25em; }
.de-doc ul ul { list-style-type: circle; }
.de-doc ol ol { list-style-type: lower-alpha; }
.de-doc li::marker { color: var(--de-ink-3); }
.de-doc ul[data-type="taskList"] { list-style: none; padding-left: 0.2em; }
.de-doc ul[data-type="taskList"] li { display: flex; gap: 10px; align-items: flex-start; }
.de-doc ul[data-type="taskList"] li > label { flex: none; margin-top: 0.3em; user-select: none; }
.de-doc ul[data-type="taskList"] li > div { flex: 1; min-width: 0; }
.de-doc ul[data-type="taskList"] li[data-checked="true"] > div { color: var(--de-ink-3); }
.de-doc ul[data-type="taskList"] input[type="checkbox"] {
  appearance: none; width: 16px; height: 16px; margin: 0; border-radius: 5px; cursor: pointer;
  background: var(--de-menu); box-shadow: inset 0 0 0 1.5px var(--de-ink-3);
  transition: background-color var(--de-quick) var(--de-ease), box-shadow var(--de-quick) var(--de-ease);
}
.de-doc ul[data-type="taskList"] input[type="checkbox"]:checked {
  background: var(--de-accent) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16' fill='none' stroke='white' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M4 8.5 6.8 11 12 5.5'/%3E%3C/svg%3E") center / 14px no-repeat;
  box-shadow: none;
}
.de-doc hr { border: 0; height: 1px; background: var(--de-rule); margin: 2em 0; }
.de-doc img { display: block; max-width: 100%; height: auto; border-radius: 10px; }
.de-doc img.ProseMirror-selectednode { outline: 2px solid var(--de-accent); outline-offset: 2px; }
.de-doc .tableWrapper { overflow-x: auto; }
.de-doc table { width: 100%; border-collapse: collapse; table-layout: fixed; font-size: 15px; line-height: 1.5; }
.de-doc th, .de-doc td { padding: 8px 12px; vertical-align: top; text-align: left; box-shadow: inset 0 -1px 0 var(--de-rule); position: relative; }
.de-doc th { font: 500 13px/1.4 var(--de-sans); color: var(--de-ink-2); background: var(--de-fill); }
.de-doc th:first-child { border-top-left-radius: 8px; } .de-doc th:last-child { border-top-right-radius: 8px; }
.de-doc td > p + p, .de-doc th > p + p { margin-top: 0.4em; }
.de-doc .selectedCell::after { content: ""; position: absolute; inset: 0; background: color-mix(in oklab, var(--de-accent) 14%, transparent); pointer-events: none; }
.de-doc div[data-callout] { padding: 12px 16px; border-radius: 12px; background: var(--de-tone-note); }
.de-doc div[data-callout="tip"] { background: var(--de-tone-tip); }
.de-doc div[data-callout="important"] { background: var(--de-tone-important); }
.de-doc div[data-callout="warning"] { background: var(--de-tone-warning); }
.de-doc div[data-callout="caution"] { background: var(--de-tone-caution); }
.de-doc div[data-callout] > * + * { margin-top: 0.5em; }
.de-doc ::selection { background: color-mix(in oklab, var(--de-accent) 22%, transparent); }
.de-doc p.is-editor-empty:first-child::before,
.de-doc .is-empty[data-placeholder]::before {
  content: attr(data-placeholder); float: left; height: 0; pointer-events: none; color: var(--de-ink-3);
}
.de-doc .ProseMirror-gapcursor::after { border-top-color: var(--de-ink); }

.de-caret { position: relative; margin: 0 -1px; border-left: 2px solid var(--de-c); word-break: normal; pointer-events: none; }
.de-caret-flag {
  position: absolute; left: -2px; bottom: 100%; padding: 1px 6px; border-radius: 6px 6px 6px 0;
  background: var(--de-c); color: #fff; font: 500 11px/16px var(--de-sans); white-space: nowrap; user-select: none;
  animation: de-flag 3.2s var(--de-ease) forwards; /* taste-ok: how long a name flag stays readable after the caret moves, not a transition */
}
@keyframes de-flag { 0%, 75% { opacity: 1; } 100% { opacity: 0; } }
.de-doc:hover .de-caret-flag { animation: none; opacity: 1; }

.de-doc > [data-changed] { position: relative; }
.de-doc > [data-changed]::before {
  content: ""; position: absolute; left: -20px; top: 0.25em; bottom: 0.25em; width: 3px; border-radius: 2px;
  background: var(--de-bar); transform-origin: top;
  animation: de-bar-in var(--de-fast) var(--de-ease), de-bar-out var(--de-slow-x) var(--de-ease) 2100ms forwards; /* taste-ok: the bar holds 2.1s so an edit out of view is still seen */
}
@keyframes de-bar-in { from { scale: 1 0; } }
@keyframes de-bar-out { to { opacity: 0; } }
@media (max-width: 640px) { .de-doc > [data-changed]::before { left: -10px; } }

.de-outline { position: sticky; top: 96px; padding-top: 48px; max-width: 220px; }
.de-outline-title { font: 500 12px/16px var(--de-sans); color: var(--de-ink-3); margin: 0 0 8px 10px; }
.de-outline button {
  display: block; width: 100%; padding: 4px 10px; border: 0; border-radius: 8px; background: transparent; text-align: left; cursor: pointer;
  font: 400 13px/18px var(--de-sans); color: var(--de-ink-3); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  transition: color var(--de-quick) var(--de-ease), background-color var(--de-quick) var(--de-ease);
}
.de-outline button[data-level="2"] { padding-left: 22px; }
.de-outline button[data-level="3"] { padding-left: 34px; }
@media (hover: hover) { .de-outline button:hover { color: var(--de-ink); background: var(--de-fill); } }
.de-outline button[aria-current="true"] { color: var(--de-ink); }

.de-status {
  position: sticky; bottom: 0; z-index: 4; display: flex; justify-content: space-between; align-items: center; gap: 16px;
  height: 40px; font: 400 12.5px/16px var(--de-sans); color: var(--de-ink-3); font-variant-numeric: tabular-nums;
  background: linear-gradient(to top, var(--de-ground) 60%, transparent);
}
.de-status-state { position: relative; display: inline-grid; overflow: hidden; height: 16px; }
.de-status-state > span { grid-area: 1 / 1; display: inline-flex; align-items: center; gap: 6px; animation: de-roll var(--de-roll-t) var(--de-ease); }
@keyframes de-roll { from { translate: 0 10px; opacity: 0; } }
.de-dot { width: 6px; height: 6px; border-radius: 50%; background: currentColor; }
.de-status-extra { display: inline-flex; align-items: center; gap: 6px; min-width: 0; margin-inline-end: auto; padding-inline-start: 16px; }
.de-status-extra > span:not([role]) { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.de-link {
  border: 0; padding: 2px 4px; margin: -2px -4px; border-radius: 6px; background: none; cursor: pointer; color: var(--de-ink); font: 500 12.5px/16px var(--de-sans);
  transition: background-color var(--de-quick) var(--de-ease);
}
@media (hover: hover) { .de-link:hover:not(:disabled) { background: color-mix(in srgb, var(--de-ink) 7%, transparent); } }
.de-link:disabled { color: var(--de-ink-3); cursor: default; }
.de-guest-input {
  width: 160px; height: 26px; padding: 0 8px; border: 0; border-radius: 8px; color: var(--de-ink); font: 400 12.5px/16px var(--de-sans);
  background: color-mix(in srgb, var(--de-ink) 6%, transparent); outline: none;
}
.de-swatches { display: inline-flex; gap: 2px; }
.de-swatch { width: 18px; height: 18px; padding: 0; border: 4px solid transparent; border-radius: 50%; cursor: pointer; background-clip: content-box; box-sizing: border-box; }
.de-swatch[aria-checked="true"] { border-width: 2px; box-shadow: inset 0 0 0 2px var(--de-ground); }
.de-dot[data-tone="good"] { background: #30a46c; }
.de-dot[data-tone="warn"] { background: #d6a100; }

.de-notice { max-width: 420px; margin: 96px auto; text-align: center; }
.de-notice h2 { font: 500 17px/24px var(--de-sans); margin: 0 0 6px; }
.de-notice p { font: 400 14px/20px var(--de-sans); color: var(--de-ink-2); margin: 0 0 16px; }
.de-primary {
  height: 36px; padding: 0 16px; border: 0; border-radius: 999px; cursor: pointer; color: var(--de-ground); font: 500 14px/20px var(--de-sans);
  background: var(--de-ink);
  transition: filter var(--de-quick) var(--de-ease), scale var(--de-press) var(--de-ease);
}
@media (hover: hover) { .de-primary:hover { filter: brightness(1.06); } }
.de-primary:active { scale: 0.96; filter: brightness(0.95); }

@media (prefers-reduced-motion: reduce) {
  .de-root *, .de-root *::before { animation-duration: 1ms !important; transition-duration: 1ms !important; } /* taste-ok: reduced motion ends travel at once and keeps a plain fade */
  .de-doc > [data-changed]::before { animation: de-bar-out 400ms linear 2100ms forwards !important; } /* taste-ok: reduced motion ends travel at once and keeps a plain fade */
}

@media print {
  @page { size: auto; margin: 20mm; }
  .de-dock, .de-rail, .de-status, .de-caret, .de-menu, .de-bubble { display: none !important; }
  .de-root { print-color-adjust: exact; -webkit-print-color-adjust: exact; }
  .de-layout { display: block; padding: 0; }
  .de-page { padding: 0; opacity: 1; }
  .de-doc { font-size: 11pt; line-height: 1.55; color: #000; }
  .de-doc h1 { font-size: 22pt; } .de-doc h2 { font-size: 15pt; } .de-doc h3 { font-size: 12.5pt; }
  .de-doc h1, .de-doc h2, .de-doc h3 { break-after: avoid; }
  .de-doc pre, .de-doc table, .de-doc img, .de-doc div[data-callout] { break-inside: avoid; }
  .de-doc a { color: inherit; }
  .de-doc > [data-changed]::before { display: none; }
}
`;

let injected = false;

/** The editor's stylesheet, added to the document once. */
export function useDocEditorStyles(): void {
  if (injected || typeof document === "undefined") return;
  injected = true;
  const style = document.createElement("style");
  style.dataset.docEditor = "";
  style.textContent = DOC_EDITOR_CSS;
  document.head.append(style);
}

/** The running title on every printed page. */
export function printTitleCss(title: string): string {
  const safe = title.slice(0, 120).replace(/[\\"]/g, "\\$&").replace(/[\n\r]/g, " ").replace(/</g, "\\3C ");
  return `@media print { @page { @top-center { content: "${safe}"; font: 400 9pt "Inter Variable", system-ui, sans-serif; color: #737373; } } }`;
}
