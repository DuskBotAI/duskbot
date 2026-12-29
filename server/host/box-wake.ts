import type { AppConfig } from "../config.ts";
import type { ScreenContainer } from "../shared-desktop-screens.ts";
import type { BotRecord } from "../store.ts";
import type { VpsComputerStatus, vpsComputerAction } from "../vps-computer.ts";

export interface BoxWakeDeps {
  /** The desktop this bot's browser runs in; null when it has none. `screens`: bots share it, each on a screen of its own. */
  desktop(bot: BotRecord): { ownerId: string; config: AppConfig; alias: string; screens: boolean } | null;
  settles(owners: string[]): Promise<boolean>;
  claim(ownerId: string): () => void;
  provision: typeof vpsComputerAction;
  starting(ownerId: string, alias: string, botId: string): void;
  ready(ownerId: string, status: VpsComputerStatus): Promise<unknown>;
  screen(botId: string, container: ScreenContainer, current: () => boolean): Promise<unknown>;
}

/** Wakes the desktop a bot's browser runs in, and its own screen there, because the person asked for its browser. */
export function createBoxWake(deps: BoxWakeDeps) {
  return async function wake(bot: BotRecord, current: () => boolean): Promise<void> {
    const desktop = deps.desktop(bot);
    if (!desktop) return;
    const { ownerId, config, alias, screens } = desktop;
    if (!await deps.settles([ownerId, bot.id])) throw new Error("this computer is being changed");
    const release = deps.claim(ownerId);
    try {
      const status = await deps.provision("provision", config, ownerId, undefined, { stillAllowed: current, onStarting: () => deps.starting(ownerId, alias, bot.id) });
      if (!status.ready || !status.container_id) throw new Error(status.problem ?? "the computer did not become ready");
      await deps.ready(ownerId, status);
      if (screens) await deps.screen(bot.id, { ownerId, sshAlias: alias, containerId: status.container_id }, current);
    } finally {
      release();
    }
  };
}
