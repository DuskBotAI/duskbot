/** The desktop app's artifact side panel loads this app with this token in its user agent. */
export const PANEL_UA_TOKEN = " DuskArtifactsPanel/1";

export function detectPanel(userAgent: string, search: string): boolean {
  return userAgent.includes(PANEL_UA_TOKEN) || new URLSearchParams(search).get("panel") === "1";
}

/** Tells the desktop app this build draws its own panel bar; it reads `data-dusk-panel` to spot an older build. */
export function markPanel(root: HTMLElement, userAgent: string, search: string): boolean {
  const panel = detectPanel(userAgent, search);
  if (panel) root.dataset.duskPanel = "1";
  return panel;
}
