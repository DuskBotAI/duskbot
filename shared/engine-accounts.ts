/** Providers dusk bot can hold several sign-ins of. Each account is its own engine, so a bot runs on the account its
 * `modelSelection.instanceId` names. An account added in Settings gets an id with its provider's prefix, which still
 * says the provider once the account is removed. */
const ADDED_ACCOUNTS = [
  { prefix: "claude-", driverKind: "claudeAgent", provider: "Claude" },
  { prefix: "chatgpt-", driverKind: "codex", provider: "ChatGPT" },
  { prefix: "antigravity-", driverKind: "antigravityAgent", provider: "Antigravity" },
] as const;

type AccountEngine = { instanceId: string; driverKind: string; access?: string; readOnly?: boolean };

/** The provider of an account added in Settings, from its id alone. */
export function addedAccount(instanceId: string): { driverKind: string; provider: string } | undefined {
  const found = ADDED_ACCOUNTS.find((family) => instanceId.startsWith(family.prefix));
  return found && { driverKind: found.driverKind, provider: found.provider };
}

/** Whether an engine is a personal sign-in of a provider that can hold several, not an API key or a company AI. */
export function isAccountEngine(engine: AccountEngine): boolean {
  return !engine.readOnly && engine.access !== "api" && engine.access !== "custom"
    && ADDED_ACCOUNTS.some((family) => family.driverKind === engine.driverKind);
}

/** The other accounts a bot on `instanceId` could run on: the same provider's sign-ins, the first one (the account
 * that came with the app) before the added ones. A removed added account still finds its provider's accounts. */
export function accountsLike<T extends AccountEngine>(engines: readonly T[], instanceId: string): T[] {
  const current = engines.find((engine) => engine.instanceId === instanceId);
  const driverKind = current ? (isAccountEngine(current) ? current.driverKind : undefined) : addedAccount(instanceId)?.driverKind;
  if (!driverKind) return [];
  const added = (engine: T) => (addedAccount(engine.instanceId) ? 1 : 0);
  return engines.filter((engine) => engine.driverKind === driverKind && isAccountEngine(engine)).sort((a, b) => added(a) - added(b));
}

type KeyEngine = { instanceId: string; access?: string; providerId?: string; readOnly?: boolean };

/** The saved API keys of the provider a bot on `instanceId` runs on (two MiniMax keys, say), in the order they were
 * added; empty when that engine is not a saved key. */
export function keysLike<T extends KeyEngine>(engines: readonly T[], instanceId: string): T[] {
  const providerId = engines.find((engine) => engine.instanceId === instanceId && engine.access === "api")?.providerId;
  if (!providerId) return [];
  return engines.filter((engine) => !engine.readOnly && engine.access === "api" && engine.providerId === providerId);
}
