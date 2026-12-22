let server: string | null = null;

/** The server the page's own origin answered for (`/.well-known/duskbot/environment`): several local workspaces can
 * take turns on one origin, so what the page keeps for its own workspace is kept under this id. Null until known. */
export function pageServer(): string | null {
  return server;
}

export function notePageServer(id: string | null): void {
  server = id;
}
