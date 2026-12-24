// Security: only this app's own page draws the list of places itself (guard is main's localWorkspaceOnly). It gets each
// row's words and kind, never a destination or callback, and can run only a row main handed it for the menu now open; a
// cloud page or a server's page keeps the native menu.
export function registerWorkspacePageMenu(ipc, guard, rowsFor) {
  let picks = new Map();
  ipc.handle("workspaces:menu-rows", guard("workspaces:menu-rows", async (_event, from) => {
    const template = await rowsFor(from === "howto" ? "howto" : undefined);
    picks = new Map(template.filter((row) => row.id && row.click).map((row) => [row.id, row.click]));
    return template.map(({ id, type, label, sublabel, checked, enabled, icon }) => ({ id, type, label, sublabel, checked, enabled, kind: icon }));
  }));
  ipc.handle("workspaces:menu-pick", guard("workspaces:menu-pick", (_event, id) => {
    const pick = typeof id === "string" ? picks.get(id) : undefined;
    picks = new Map();
    pick?.();
  }));
}
