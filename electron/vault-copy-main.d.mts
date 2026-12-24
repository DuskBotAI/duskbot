/** Main's side of Settings > Vault's Copy to: registers the vault-copy:* handlers on ipcMain. */
export declare function installVaultCopyMain(deps: {
  ipcMain: { handle(channel: string, handler: (event: unknown, ...args: unknown[]) => unknown): void };
  isLocal(event: unknown): boolean;
  pageOrigin(event: unknown): string | null | undefined;
  localRequest(route: string, init?: RequestInit): Promise<Response>;
  handoff(what: unknown): unknown;
  fetch: typeof fetch;
  environments(): unknown[];
  cloud(): unknown;
  ownHome: unknown;
  log?(line: string): void;
}): void;
