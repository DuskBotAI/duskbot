// A reply with a card, through a real server: what every client that does not draw cards is given.
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
import { launchVerificationServer } from "../scripts/control-dusk.ts";
import { openSse } from "./testing/sse.ts";

const REPLY = "Here is the drive:\n\n```card\n# Road trip\nDistance: 50 to 800 km, 300\nSpeed: 60 to 130 km/h, 100\nTime = Distance / Speed hours\n- [x] Fill the tank\n[Show stops]\n```\n\nWant a longer route?";
const PLAIN = "Here is the drive:\n\n**Road trip**\nDistance: 300 km\nSpeed: 100 km/h\nTime: 3 hours\n☑ Fill the tank\n→ Show stops\n\nWant a longer route?";

/** Everything in an answer but the one field that only a client that draws cards reads. */
const known = (value: unknown) => JSON.stringify(value, (key, inner) => (key === "written" ? undefined : inner));

/** Where an answer still holds a card's own spelling. */
function spelled(value: unknown, at = ""): string[] {
  if (typeof value === "string") return /```|= Distance|\[Show stops\]|\[x\]/.test(value) ? [`${at}: ${value.slice(0, 60)}`] : [];
  if (!value || typeof value !== "object") return [];
  return Object.entries(value).flatMap(([key, inner]) => (key === "written" ? [] : spelled(inner, `${at}/${key}`)));
}

it("gives every client words it can show, and the card beside them", async () => {
  const scratch = mkdtempSync(join(tmpdir(), "dusk-chat-cards-"));
  const fixture = await launchVerificationServer({ ...process.env, FAKE_CLAUDE_REPLIES: JSON.stringify([REPLY]), FAKE_CLAUDE_REPLY_STATE: join(scratch, "replies") });
  const read = async (path: string) => { const response = await fetch(fixture.info.url + path); expect(response.status, path).toBe(200); return response; };
  const post = async (path: string, body: unknown) => (await fetch(fixture.info.url + path, { method: "POST", headers: { "content-type": "application/json", origin: fixture.info.url }, body: JSON.stringify(body) })).json() as Promise<any>;
  const live = await openSse(`${fixture.info.url}/api/events`);
  try {
    const { bot } = await post("/api/bots", { name: "Nova" });
    await post(`/api/bots/${bot.id}/messages`, { text: "how long is the drive" });
    const isReply = (message: any) => message?.role === "bot" && message.kind === "text" && message.text.includes("Road trip");
    const landed = await live.until((frame) => frame.kind === "message" && isReply(frame.message), 30_000);
    expect(landed.message).toMatchObject({ text: PLAIN, written: REPLY });
    await live.until((frame) => frame.kind === "runtime" && frame.event?.type === "turn.completed" && frame.event.threadId === landed.threadId, 30_000);

    const threadId = landed.threadId as string;
    const answers: Record<string, any> = {
      bots: await (await read("/api/bots")).json(),
      page: await (await read(`/api/threads/${threadId}/messages?limit=20`)).json(),
      whole: await (await read(`/api/threads/${threadId}/messages`)).json(),
      around: await (await read(`/api/threads/${threadId}/messages?around=${landed.message.id}&limit=5`)).json(),
      search: await (await read("/api/search?q=Fill%20the%20tank")).json(),
      searchKey: await (await read("/api/search?q=Show%20stops")).json(),
      exportMarkdown: await (await read(`/api/threads/${threadId}/export`)).text(),
      exportJson: await (await read(`/api/threads/${threadId}/export?format=json`)).json(),
      frames: live.frames,
    };
    for (const [name, answer] of Object.entries(answers)) {
      expect(known(answer), name).toContain(name === "searchKey" ? "Show stops" : "Road trip");
      expect(spelled(answer), name).toEqual([]);
    }
    for (const name of ["page", "whole", "around"]) expect(answers[name].messages.find(isReply), name).toMatchObject({ text: PLAIN, written: REPLY });
    expect(answers.search.hits).toHaveLength(1);
    expect(answers.searchKey.hits).toHaveLength(1);
  } finally {
    live.close();
    await fixture.close();
    rmSync(scratch, { recursive: true, force: true });
  }
}, 90_000);
