import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";
import { launchVerificationServer, runControlDusk } from "../scripts/control-dusk.ts";
import { handleToolCall, request } from "../scripts/mcp-server.ts";

it("a reply to a member's message in a led room is answered by that member, not the lead", async () => {
  const session = await launchVerificationServer(process.env, undefined, undefined, undefined, { scripted: true });
  const env = { DUSK_URL: session.info.url };
  const cli = (...args: string[]) => runControlDusk(args, { env }) as Promise<any>;
  const api = (path: string, body?: unknown, method = "POST") => request(path, body === undefined ? {} : { method, body: JSON.stringify(body) }, session.info.url) as Promise<any>;
  const tool = (name: string, args: Record<string, unknown>) => handleToolCall(name, args, (path, options) => request(path, options, session.info.url)) as Promise<any>;
  try {
    const nova = (await cli("new-bot", "--name", "Nova", "--section", "A")).bot;
    const quill = (await cli("new-bot", "--name", "Quill", "--section", "A")).bot;
    const room = (await tool("create_channel", { name: "Launch", member_ids: [nova.id, quill.id] })).channel;
    await api(`/api/groups/${room.id}`, { defaultResponder: { kind: "member", botId: nova.id, leader: true } }, "PATCH");
    const planPath = join(session.info.dataDir, "room-plan.json");
    writeFileSync(planPath, JSON.stringify({
      [nova.id]: { turns: [{ reply: "Nova here." }, { reply: "Nova again." }] },
      [quill.id]: { turns: [{ reply: "Quill drafted the post." }, { reply: "Quill answers the reply." }] },
    }));
    const turns = () => readFileSync(`${planPath}.evidence.jsonl`, "utf8").trim().split("\n").map((line) => JSON.parse(line).botId as string);
    const settle = async () => expect((await cli("wait", "--channel", room.id, "--timeout", "60")).status).toBe("settled");

    await cli("send-channel", "--channel", room.id, "--text", "@Quill draft the post");
    await settle();
    expect(turns()).toEqual([quill.id]);
    const messages = async () => (await api(`/api/threads/${room.activeTaskId}/messages`, undefined, "GET")).messages as any[];
    const drafted = (await messages()).find((m) => m.role === "bot" && m.kind === "text" && m.from?.botId === quill.id);
    expect(drafted?.text).toBe("Quill drafted the post.");

    // a plain quote-reply, no @: the writer answers and the lead stays out of it
    await api(`/api/groups/${room.id}/messages`, { text: "make it shorter", replyToId: drafted.id, threadId: room.activeTaskId });
    await settle();
    expect(turns()).toEqual([quill.id, quill.id]);
    const sent = (await messages()).find((m) => m.role === "user" && m.text === "make it shorter");
    expect(sent?.replyToId).toBe(drafted.id);

    // with no reply the room's lead still takes the line
    await cli("send-channel", "--channel", room.id, "--text", "anything else?");
    await settle();
    expect(turns()).toEqual([quill.id, quill.id, nova.id]);
  } finally {
    await session.close();
  }
}, 120_000);
