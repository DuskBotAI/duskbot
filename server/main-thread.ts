import { apartThread } from "../shared/wire.ts";

interface MainThreadCandidate {
  threadId: string;
  createdAt: number;
  askedAt?: number;
  archivedAt?: number;
  routineRunId?: string;
  background?: true;
  chatApp?: boolean;
  /** Set on a thread a bot opened (start_thread, a teammate's hand-off): a job beside the person's chat, not their chat. */
  openedBy?: unknown;
  /** Set on a conversation the person started beside another one (/new): never main by being written in, only by their choice. */
  side?: boolean;
}

export function oldestThread(tasks: readonly MainThreadCandidate[]): string | undefined {
  const visible = tasks.filter((task) => !apartThread(task));
  const open = visible.filter((task) => task.archivedAt === undefined);
  return (open.length ? open : visible).reduce<MainThreadCandidate | undefined>(
    (oldest, task) => (!oldest || task.createdAt < oldest.createdAt ? task : oldest), undefined,
  )?.threadId;
}

export function wasOldestThread(tasks: readonly MainThreadCandidate[], threadId: string): boolean {
  const saved = tasks.find((task) => task.threadId === threadId && !apartThread(task));
  return saved !== undefined && !tasks.some((task) => !apartThread(task) && task.archivedAt === undefined && task.createdAt < saved.createdAt);
}

/** The thread a bot opens to when threads are hidden: the one the person chose (while it is open), else the open thread
 * they last wrote in, else the selected one, else the oldest. A chat app's thread (Telegram, Discord) and a job a bot
 * opened are the last one written in, or the selected one, only when the bot has no open thread of the person's own:
 * writing in a job to steer it never hides the chat the person started from. The same holds for a side
 * conversation (/new): only "Set as main thread" moves main to it. */
export function mainThread(tasks: readonly MainThreadCandidate[], selectedId?: string, chosenId?: string): string | undefined {
  const open = tasks.filter((task) => !apartThread(task) && task.archivedAt === undefined);
  if (chosenId && open.some((task) => task.threadId === chosenId)) return chosenId;
  const own = open.filter((task) => !task.chatApp && !task.openedBy && !task.side);
  const notChatApp = open.filter((task) => !task.chatApp);
  const pool = own.length ? own : notChatApp.length ? notChatApp : open;
  const asked = pool.reduce<MainThreadCandidate | undefined>(
    (latest, task) => ((task.askedAt ?? -1) > (latest?.askedAt ?? -1) ? task : latest), undefined,
  );
  return asked?.threadId ?? pool.find((task) => task.threadId === selectedId)?.threadId ?? oldestThread(own.length ? own : tasks);
}
