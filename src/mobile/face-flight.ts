import { androidPage, prefersReducedMotion } from "./motion";

const FLIGHT_MS = 400;
/** A chat that has not drawn its face by then goes without the flight. */
const WAIT_MS = 600;

const matrix = (element: Element) => new DOMMatrixReadOnly(getComputedStyle(element).transform);

/** The face chosen for a new bot leaves the form and lands as the face in the chat that opens. */
export function flyFaceToChat(from: HTMLElement): void {
  const app = from.closest(".dusk-mobile");
  if (!app || typeof from.animate !== "function" || prefersReducedMotion()) return;
  const start = from.getBoundingClientRect();
  const flying = from.cloneNode(true) as HTMLElement;
  flying.setAttribute("aria-hidden", "true");
  flying.style.cssText = `position:fixed;left:${start.left}px;top:${start.top}px;width:${start.width}px;height:${start.height}px;margin:0;z-index:80;pointer-events:none;transform-origin:0 0`;
  app.append(flying);
  from.style.visibility = "hidden";
  const since = performance.now();
  const seek = () => {
    const face = app.querySelector<HTMLElement>("[data-mobile-chat] [data-chat-face]");
    const end = face?.getBoundingClientRect();
    if (!face || !end?.width) {
      if (performance.now() - since < WAIT_MS) requestAnimationFrame(seek);
      else flying.remove();
      return;
    }
    const nav = app.querySelector(":scope > .mobile-nav");
    const left = end.left - (nav ? matrix(nav).m41 : 0);
    face.style.visibility = "hidden";
    const flight = flying.animate([{ transform: "none" }, { transform: `translate(${left - start.left}px, ${end.top - start.top}px) scale(${end.width / start.width})` }], { duration: FLIGHT_MS, easing: androidPage.css, fill: "both" });
    flight.onfinish = () => { face.style.visibility = ""; flying.remove(); };
  };
  requestAnimationFrame(seek);
}
