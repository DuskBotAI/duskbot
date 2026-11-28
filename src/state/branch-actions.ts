import type { Bot, Message } from "./store";
import { visibleMessages } from "./snapshot-navigation";

type BranchState = {
  bots: Bot[];
};

function updateBot<S extends BranchState>(state: S, botId: string, update: (bot: Bot) => Bot): S {
  return { ...state, bots: state.bots.map((bot) => (bot.id === botId ? update(bot) : bot)) };
}

/** Switch to another edit version, descending to that branch's newest leaf. */
export function reduceSwitchBranch<S extends BranchState>(
  state: S,
  action: { botId: string; messageId: string },
  bump: (state: S, threadId: string) => S,
): S {
  const bot = state.bots.find((candidate) => candidate.id === action.botId);
  if (!bot) return state;
  let cur = action.messageId;
  for (;;) {
    const children = bot.messages.filter((message) => message.parentId === cur);
    if (!children.length) break;
    cur = children.reduce((a, b) => (b.at >= a.at ? b : a)).id;
  }
  return updateBot(bump(state, bot.threadId), action.botId, (next) => ({ ...next, activeLeafId: cur }));
}

/** Hide this message and everything after it on the visible branch. */
export function reduceTruncateFrom<S extends BranchState>(
  state: S,
  action: { botId: string; messageId: string },
  bump: (state: S, threadId: string) => S,
): S {
  const bot = state.bots.find((candidate) => candidate.id === action.botId);
  if (!bot) return state;
  const path = visibleMessages(bot);
  const index = path.findIndex((message: Message) => message.id === action.messageId);
  if (index < 0) return state;
  const leaf = path[index]!.parentId ?? null;
  const removed = path.slice(index);
  return updateBot(bump(state, bot.threadId), action.botId, (next) => ({
    ...next,
    activeLeafId: leaf,
    ...(next.pinnedMessageId && removed.some((message) => message.id === next.pinnedMessageId) ? { pinnedMessageId: "" } : {}),
  }));
}
