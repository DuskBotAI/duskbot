// A bot's running turn asks permission in one room thread while another is open. Real server on the fake ACP engine: the
// room list alone says which thread waits, for exactly as long as the approval is open.
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";
import type { WireGroup } from "../shared/wire.ts";
import { hostTimeout } from "./testing/host-timeout.ts";
import { launchRestartableServer } from "./testing/restartable-server.ts";

const COMMAND = "echo private-room-detail";
const POLL = { timeout: 20_000, interval: 50 };

it.skipIf(process.platform === "win32")("shows a room thread's approval on that thread until it is answered, stopped or its server restarts", async () => {
  const server = await launchRestartableServer({ instances: { droid: {
    driver: "droidAgent", displayName: "Droid fixture", config: { cli: fileURLToPath(new URL("./testing/fake-acp-cli.ts", import.meta.url)) },
    environment: { FACTORY_API_KEY: "fixture-only", FAKE_ACP_MODE: "permission", FAKE_ACP_PERMISSION_TOOL_CALL: JSON.stringify({ kind: "execute", rawInput: { command: COMMAND }, title: COMMAND }) },
  } } });
  const events = new AbortController();
  try {
    const api = async (path: string, body?: unknown, method = body === undefined ? "GET" : "POST") => {
      const response = await fetch(server.url + path, { method, headers: { "content-type": "application/json", origin: server.url }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
      const parsed = await response.json() as any;
      expect(response.status, `${method} ${path}: ${JSON.stringify(parsed)}`).toBeLessThan(300);
      return parsed;
    };
    const models = (await api("/api/instances")).instances.find((one: any) => one.instanceId === "droid").models;
    const bot = (await api("/api/bots", { name: "Asker", modelSelection: { instanceId: "droid", model: models.default } })).bot;
    await api(`/api/bots/${bot.id}`, { approvalMode: "ask" }, "PATCH");
    const room = (await api("/api/groups", { name: "Launch", memberIds: [bot.id] })).group as WireGroup;
    const asking = room.threadId;
    const open = (await api(`/api/groups/${room.id}/tasks`, { title: "Open thread" })).group.threadId as string;

    const frames: string[] = [];
    void (async () => {
      const response = await fetch(`${server.url}/api/events`, { signal: events.signal });
      const decoder = new TextDecoder();
      let rest = "";
      for await (const chunk of response.body!) {
        const parts = (rest + decoder.decode(chunk, { stream: true })).split("\n\n");
        rest = parts.pop()!;
        frames.push(...parts);
      }
    })().catch(() => {});

    const tasks = async () => ((await api("/api/bots?messages=0")).groups as WireGroup[]).find((group) => group.id === room.id)!.tasks!;
    const activities = async () => Object.fromEntries((await tasks()).map((task) => [task.threadId, task.activity ?? null]));
    const waiting = { [asking]: "waiting-on-you", [open]: null }, clear = { [asking]: null, [open]: null };
    const working = async () => (await tasks()).find((task) => task.threadId === asking)!.working;
    const card = async () => ((await api(`/api/threads/${asking}/messages`)).messages as any[]).find((row) => row.card?.requestId && !row.card.answered)?.card;
    const ask = async () => {
      await api(`/api/groups/${room.id}/messages`, { text: "Run it", threadId: asking });
      await expect.poll(activities, POLL).toEqual(waiting);
    };

    await ask();
    expect(await working()).toBe(true);
    expect(JSON.stringify(await tasks())).not.toContain("private-room-detail");
    await expect.poll(() => frames.some((frame) => frame.includes('"kind":"group"') && frame.includes('"activity":"waiting-on-you"')), POLL).toBe(true);
    expect((await api("/api/notifications")).notifications.filter((note: any) => note.kind === "approval")).toHaveLength(1);
    await api(`/api/threads/${asking}/respond`, { requestId: (await card()).requestId, behavior: "allow" });
    await expect.poll(activities, POLL).toEqual(clear);
    await expect.poll(working, POLL).toBe(false);

    await ask();
    await api(`/api/groups/${room.id}/interrupt`, { threadId: asking });
    await expect.poll(activities, POLL).toEqual(clear);
    await expect.poll(working, POLL).toBe(false);

    await ask();
    events.abort();
    await server.stop();
    await server.start();
    expect(await activities()).toEqual(clear);
  } finally {
    events.abort();
    await server.close();
  }
}, hostTimeout(120_000));
