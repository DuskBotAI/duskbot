// Runs before the app so the first paint already has the right ground; the shell CSP allows no inline script.
import { markPanel } from "./lib/panel-detect";

let choice: string | null = null;
try { choice = localStorage.getItem("dusk-artifacts-theme"); } catch { /* storage refused */ }
const pinned = /(?:^#|&)theme=(light|dark)(?:&|$)/.exec(location.hash)?.[1];
document.documentElement.dataset.theme = pinned ? pinned : choice === "light" || choice === "dark" ? choice : matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
markPanel(document.documentElement, navigator.userAgent, location.search);
