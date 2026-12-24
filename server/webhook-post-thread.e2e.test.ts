import { expect, it } from "vitest";
import { launchVerificationServer, runControlDusk } from "../scripts/control-dusk.ts";

it("keeps a post webhook's lines in a hidden Updates thread and lands each in the starred chat, a new one after the old was deleted", async () => {
  const fixture = await launchVerificationServer(process.env, undefined, undefined, undefined, { scripted: true });
  const { url } = fixture.info;
  const api = async (method: string, path: string, body?: unknown, status = 200) => {
    const response = await fetch(`${url}${path}`, {
      method, headers: { "content-type": "application/json", origin: url },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const value = await response.json() as any;
    expect(response.status, `${method} ${path}: ${JSON.stringify(value)}`).toBe(status);
    return value;
  };
  const updates = async (botId: string) => ((await api("GET", "/api/bots")).bots.find((bot: any) => bot.id === botId).tasks as any[])
    .filter((task) => task.title === "Updates");
  try {
    const { bot } = await runControlDusk(["new-bot", "--name", "Poster", "--url", url]) as any;
    const hook = await api("POST", "/api/webhooks", { name: "Deploys", prompt: "", botId: bot.id, delivery: "post" }, 201);
    const deliver = (text: string) => fetch(hook.credential.url, {
      method: "POST", headers: { authorization: `Bearer ${hook.credential.secret}`, "content-type": "application/json" }, body: JSON.stringify({ text }),
    });

    expect((await deliver("First deploy.")).status).toBe(202);
    const [first] = await updates(bot.id);
    expect(first).toBeDefined();
    await api("DELETE", `/api/bots/${bot.id}/tasks/${first.threadId}`);

    expect((await deliver("Second deploy.")).status).toBe(202);
    const [second] = await updates(bot.id);
    expect(second?.threadId).toBeDefined();
    expect(second.threadId).not.toBe(first.threadId);
    expect([first.background, second.background, second.unread]).toEqual([true, true, false]);
    const messages = (await api("GET", `/api/threads/${second.threadId}/messages?limit=50`)).messages as any[];
    expect(messages.map((message) => message.text)).toContain("Second deploy.");
    const starred = (await api("GET", "/api/bots")).bots.find((one: any) => one.id === bot.id);
    expect(starred.tasks.filter((task: any) => !task.background && !task.routineRunId).map((task: any) => task.threadId)).toEqual([starred.mainThreadId]);
    const landed = (await api("GET", `/api/threads/${starred.mainThreadId}/messages?limit=50`)).messages as any[];
    expect(landed.filter((message) => message.automation?.trigger === "post").map((message) => message.text)).toEqual(["First deploy.", "Second deploy."]);
    expect(starred.tasks.find((task: any) => task.threadId === starred.mainThreadId).unread).toBe(true);
    const { webhooks } = await api("GET", "/api/webhooks");
    expect(webhooks.find((candidate: any) => candidate.id === hook.webhook.id)?.resultsThreadId).toBe(second.threadId);
  } finally {
    await fixture.close();
  }
}, 120_000);
