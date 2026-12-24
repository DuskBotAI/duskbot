import { approvalModeFor, modelSwitchNeedsAsk } from "../../shared/approval-mode.ts";
import type { ModelSelection } from "../../shared/wire.ts";
import { addedAccount } from "../../shared/engine-accounts.ts";
import { goneModelBackup, otherAccountOf } from "../automatic-recovery.ts";
import type { DefaultSelectionContext, SelectableInstance } from "../default-model-selection.ts";
import type { ProviderRegistry } from "../harness/registry.ts";
import { conversationLanguage, serverLine } from "../server-lines.ts";
import type { Store } from "../store.ts";

type Backup = Pick<ModelSelection, "instanceId" | "model">;

export interface GoneModelDeps {
  store: Pick<Store, "bot" | "taskByThread" | "projectBotForTask" | "applyModelDefault" | "tasks" | "followBotModel" | "appendMessage">;
  registry: Pick<ProviderRegistry, "get" | "instances" | "access" | "knownSnapshot">;
  /** The engines a person can pick, as the server lists them (found ones marked). */
  selectable<T extends SelectableInstance>(instances: readonly T[]): T[];
  context: DefaultSelectionContext;
  recovery(): { enabled: boolean; backup?: Backup } | undefined;
  /** The engine is held at a usage limit now. */
  held(instanceId: string): boolean;
  /** Nothing may move now: the thread or a channel turn is working, or the provider is being updated or moved. */
  settling(botId: string, threadId: string, instanceId: string): boolean;
  /** The bot's selection with the effort a new bot gets on that engine. */
  withEffort(pick: Backup): ModelSelection;
  modelName(selection: ModelSelection): string;
}

/** A bot whose AI is gone from here (removed, renamed, its gateway gone) moves to its backup before the send goes out,
 * and says so once in this chat with Pick a model beside it. A removed account moves to another account of the same
 * provider first, keeping the model and its settings. With no usable backup nothing moves and the send is
 * refused as before, with its Pick a model card. */
export function createGoneModel(deps: GoneModelDeps) {
  const { store, registry } = deps;
  /** Every engine here as last read: no probe, so a turn never waits on one. */
  const engines = () => deps.selectable(registry.instances().map((engine) => ({ instanceId: engine.instanceId, driverKind: engine.driverKind, displayName: engine.displayName, enabled: engine.enabled, access: registry.access(engine.instanceId), models: engine.models, snapshot: registry.knownSnapshot(engine.instanceId) ?? { state: "unavailable" as const, reason: "not read yet" }, capabilities: engine.adapter.capabilities })));
  function move(botId: string, threadId: string): void {
    const bot = store.bot(botId), from = bot?.modelSelection;
    if (!bot || !from?.instanceId || registry.get(from.instanceId) || bot.approvalGrant || deps.settling(botId, threadId, from.instanceId)) return;
    const own = store.taskByThread(botId, threadId)?.modelSelection;
    if (own && own.instanceId !== from.instanceId && registry.get(own.instanceId)) return;
    const thread = store.projectBotForTask(botId, threadId);
    const options = { context: deps.context, held: deps.held,
      needsAsk: (to: { driverKind: string }) => [bot, ...(thread ? [thread] : [])].some((target) => modelSwitchNeedsAsk(approvalModeFor(target), undefined, to.driverKind)) };
    const account = addedAccount(from.instanceId), all = engines();
    const sibling = account ? otherAccountOf(all, from, options) : null;
    const pick = sibling ?? goneModelBackup(bot, all, from, { ...options, recovery: deps.recovery() });
    if (!pick) return;
    const next: ModelSelection = sibling
      ? { ...from, ...sibling, ...(sibling.model === from.model ? {} : { variant: undefined }) }
      : deps.withEffort(pick);
    if (next.variant === undefined) delete next.variant;
    store.applyModelDefault(botId, next);
    const onIt = store.tasks(botId).filter((task) => task.modelSelection?.instanceId === from.instanceId).map((task) => task.threadId);
    if (onIt.length) store.followBotModel(botId, onIt);
    console.log(`[model] bot ${botId}: provider instance "${from.instanceId}" is gone, moved to ${sibling ? "another account of its provider" : "its backup"} ${next.instanceId} / ${next.model}`);
    const language = conversationLanguage(threadId);
    store.appendMessage(threadId, { role: "bot", kind: "activity", tool: {
      name: `notice: ${sibling && account
        ? serverLine(language, "server.model.accountGoneMoved", { bot: bot.name, provider: account.provider, next: deps.modelName(next) })
        : from.model
        ? serverLine(language, "server.model.goneMoved", { model: from.model, bot: bot.name, next: deps.modelName(next) })
        : serverLine(language, "server.model.goneMovedUnnamed", { bot: bot.name, next: deps.modelName(next) })}`,
      ok: true, pickModel: true,
    } });
  }
  return { engines, move };
}
