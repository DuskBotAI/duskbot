// One Claude instance's model list: dusk bot's own rows and the person's extras, plus what the installed Claude Code names.
import type { ModelCatalog } from "../contracts.ts";
import { laterStartup, openStartupModelCatalog, unconfirmedModelCatalog, writeStartupModelCache } from "../startup-model-catalog.ts";
import { claudeCliModels, withClaudeModels } from "./claude-cli-models.ts";

interface ClaudeModelListInput {
  instanceId: string;
  cli: string;
  environment: () => NodeJS.ProcessEnv;
  /** A company's instance: its list is never read here. */
  managed: boolean;
  /** The list is somebody's choice, so the CLI adds nothing to it. */
  fixed: boolean;
  current: () => ModelCatalog;
  use: (catalog: ModelCatalog) => void;
  read: () => Promise<ModelCatalog>;
  blocks: { refresh(force?: boolean): Promise<void> };
}

export async function openClaudeModelList(input: ClaudeModelListInput) {
  const { instanceId, managed, fixed, current, use, blocks } = input;
  let version: string | null = null;
  let named: string[] = [];
  let failure: string | null = null;
  const save = () => { try { writeStartupModelCache(instanceId, current()); } catch {} };

  /** Adds what the installed CLI offers; the last answer stands while it cannot say. */
  const askCli = async (when: { changed?: boolean; onlyChanged?: boolean } = {}): Promise<void> => {
    if (fixed) return;
    const asked = version;
    const said = await claudeCliModels(input.cli, input.environment(), asked, when);
    // The version was learned meanwhile: the answer is kept under it, so an update made while dusk bot is closed shows.
    if (asked === null && version !== null) await claudeCliModels(input.cli, input.environment(), version, { onlyChanged: true });
    if (said.ids.length) named = said.ids;
    if (said.failure && said.failure !== failure) console.warn(`[engines] ${instanceId}: Claude Code did not list its models (${said.failure}); using dusk bot's own list`);
    failure = said.failure ?? null;
    const added = withClaudeModels(current(), named);
    if (added === current()) return;
    use(added);
    await blocks.refresh(true);
    save();
  };
  const readOwn = async (): Promise<void> => {
    if (managed) return;
    try {
      const own = await input.read();
      if (own.options.length) use(withClaudeModels(own, named)); else unconfirmedModelCatalog(current());
      await blocks.refresh(true);
    } catch { unconfirmedModelCatalog(current()); }
    save();
  };
  const refresh = async (): Promise<void> => {
    await readOwn();
    await askCli();
  };

  // A first start waits for its list, so there the CLI is asked behind it.
  const firstStart = !laterStartup();
  const opened = managed ? null : await openStartupModelCatalog({ instanceId, use, current, refresh: firstStart ? readOwn : refresh });
  return {
    refresh,
    startup: opened?.pending ?? (firstStart && !managed ? askCli() : null),
    /** An updated Claude Code can offer other models: its list is read again before the new version is shown. */
    sawVersion: async (seen: string): Promise<void> => {
      const before = version;
      version = seen;
      if (before === seen) return;
      if (before === null) return askCli({ onlyChanged: true });
      await readOwn();
      await askCli({ changed: true });
    },
  };
}
