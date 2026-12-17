// How the docked artifact's page comes in over the app's placeholder: main and the preview harness share these.
/** The page comes in over the app's own placeholder once it has drawn, and goes the same way, faster. */
export const PAGE_FADE_IN_MS = 400;
export const PAGE_FADE_OUT_MS = 150;
/** Past this the artifacts app has given up on its own loading (its preview is stuck): it is shown as it is. */
export const DRAWN_MAX_MS = 12_000;

/** Each page is see-through until main marks it shown, so it never draws over the app half-loaded. */
export const REVEAL_CSS = `html{transition:opacity ${PAGE_FADE_IN_MS}ms ease-in-out,filter ${PAGE_FADE_IN_MS}ms ease-in-out}`
  + "html:not([data-dusk-shown]){opacity:0;filter:blur(2px)}"
  + `html[data-dusk-leaving]{transition-duration:${PAGE_FADE_OUT_MS}ms}`;

/**
 * Whether the artifacts app has drawn the artifact rather than one of its loading states: something on the page and in
 * its stage, no stage mid-swap, no busy placeholder outside an app preview, and every app preview's cover started and
 * faded out.
 */
export const DRAWN_CHECK = `(() => {
  const d = document, root = d.getElementById("root") || d.body;
  if (d.readyState !== "complete" || !root || !(root.innerText.trim() || root.querySelector("iframe, img, canvas, svg"))) return false;
  const drew = (el) => Boolean(el.innerText.trim() || el.querySelector("iframe, img, canvas, svg"));
  for (const stage of d.querySelectorAll("[data-crossfade]")) if (stage.getAttribute("data-crossfade") !== "shown" || !drew(stage)) return false;
  for (const well of d.querySelectorAll("[data-preview-state]")) {
    const phase = well.getAttribute("data-preview-state");
    if (phase === "loading") return false;
    if (phase === "ready" && parseFloat(getComputedStyle(well).opacity) > 0.02) return false;
  }
  for (const busy of d.querySelectorAll('[aria-busy="true"]')) if (!busy.closest("[data-preview-state]")) return false;
  return true;
})()`;

