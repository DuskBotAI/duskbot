// What a case sets up before the turn under test, through the app's own routes: more bots, real turns in other chats,
// other bots' chats or a room, real turns earlier in the thread under test, and a fold of that thread.
import type { client } from "../memory-eval/client.ts";
import type { Case } from "./cases.ts";

type Api = ReturnType<typeof client>;
type Wait = (api: Api, threadId: string, timeoutMs: number) => Promise<string>;

export async function prepare(api: Api, item: Case, bot: { id: string }, model: string, wait: Wait): Promise<string> {
  const setup = item.setup ?? {};
  const others = new Map<string, string>();
  for (const name of setup.bots ?? []) others.set(name, (await api.createBot(name, model)).id);
  const send = async (botId: string, threadId: string, lines: string[]) => {
    for (const text of lines) {
      await api.call("POST", `/api/bots/${botId}/messages`, { text, threadId });
      await wait(api, threadId, 240_000);
    }
  };
  const seeds = setup.seed ?? [];
  for (const seed of seeds) {
    const where = seed.where;
    if (where === "here") continue;
    if (where === "own") await send(bot.id, await api.newThread(bot.id), seed.lines);
    else if ("bot" in where) {
      const id = others.get(where.bot)!;
      await send(id, await api.newThread(id), seed.lines);
    } else {
      const { group } = await api.call("POST", "/api/groups", { name: "Planning", memberIds: where.room.map((name) => others.get(name)!) });
      await api.call("PATCH", `/api/groups/${group.id}/setup`, { action: "skip" }).catch(() => undefined);
      for (const text of seed.lines) {
        await api.call("POST", `/api/groups/${group.id}/messages`, { text });
        await wait(api, group.threadId, 240_000);
      }
    }
  }
  const threadId = await api.newThread(bot.id);
  for (const seed of seeds) if (seed.where === "here") await send(bot.id, threadId, seed.lines);
  if (setup.compact) {
    await api.call("POST", `/api/bots/${bot.id}/compact`, { threadId });
    await wait(api, threadId, 240_000);
    const messages = (await api.call("GET", `/api/threads/${threadId}/messages?limit=200`)).messages as Array<{ kind?: string }>;
    if (!messages.some((m) => m.kind === "compaction")) throw new Error(`${item.id}: the thread was not compacted`);
  }
  return threadId;
}
