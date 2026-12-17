// A bot changes dusk for its owner, and decides small things itself, on one server of the person's own with the scripted
// fake engine. Scout, on a line the person typed, moves Quill to another model and sets up a routine for Quill; the same
// calls from a run a webhook started change nothing. At the default level a choice Scout could make itself is not put to
// the person, while a deletion still is. It proves where things land, not a model's judgement.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";

import { launchVerificationServer, runControlDusk } from "../scripts/control-dusk.ts";
import { hostTimeout } from "./testing/host-timeout.ts";

type Row = Record<string, any>;
const jsonl = (path: string): any[] => existsSync(path)
  ? readFileSync(path, "utf8").trim().split("\n").filter(Boolean).map((line) => JSON.parse(line)) : [];

async function scenario(test: (f: Row) => Promise<void>) {
  const session = await launchVerificationServer({ ...process.env }, undefined, undefined, undefined, { scripted: true });
  const { url, dataDir } = session.info;
  try {
    const api = async (method: string, path: string, body?: unknown) => {
      const response = await fetch(`${url}${path}`, { method, headers: { "content-type": "application/json", origin: url },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }), signal: AbortSignal.timeout(20_000) });
      const raw = await response.text();
      let parsed: any = raw;
      try { parsed = JSON.parse(raw); } catch {}
      return { status: response.status, body: parsed };
    };
    const bot = async (name: string) => ((await runControlDusk(["new-bot", "--name", name, "--url", url])) as any).bot;
    const scout = await bot("Scout");
    const quill = await bot("Quill");
    const planPath = join(dataDir, "room-plan.json");
    const plan: Record<string, { script: unknown[] }> = { [scout.id]: { script: [] }, [quill.id]: { script: [] } };
    const script = (botId: string, ...entries: unknown[]) => {
      plan[botId]!.script.push(...entries);
      writeFileSync(planPath, JSON.stringify(plan));
    };
    writeFileSync(planPath, JSON.stringify(plan));
    const say = async (botId: string, threadId: string, text: string) => {
      const sent = await api("POST", `/api/bots/${botId}/messages`, { text, threadId });
      expect(sent.status, JSON.stringify(sent.body)).toBeLessThan(300);
    };
    const turn = (key: string) => jsonl(`${planPath}.evidence.jsonl`).find((candidate) => candidate.planKey === key);
    /** What each scripted step of a turn got back, as text. */
    const results = (key: string): string[] => (turn(key)?.evidence ?? []).filter((entry: any) => entry?.step)
      .map((entry: any) => String(entry.response.result?.content?.[0]?.text ?? entry.response.error?.message ?? ""));
    const bots = async (): Promise<Row[]> => (await api("GET", "/api/bots?messages=0")).body.bots;
    const quillNow = async (): Promise<Row> => (await bots()).find((one: Row) => one.id === quill.id)!;
    const routines = async (): Promise<Row[]> => (await api("GET", "/api/routines")).body.routines;
    const messages = async (threadId: string): Promise<Row[]> => (await api("GET", `/api/threads/${threadId}/messages?limit=300`)).body.messages ?? [];
    const otherModel = async (selection: { instanceId: string; model: string }) => {
      const { instances } = (await api("GET", "/api/instances")).body as { instances: Array<{ instanceId: string; models: { options: Array<{ id: string }> } }> };
      return instances.find((one: Row) => one.instanceId === selection.instanceId)!.models.options.find((option) => option.id !== selection.model)!.id;
    };
    const f: Row = { api, scout, quill, chat: scout.activeTaskId as string, script, say, turn, results, quillNow, routines, messages, otherModel }; await test(f);
  } finally {
    await session.close();
  }
}

it("an owner's turn changes a sibling bot's model and sets up a routine for it", () => scenario(async (f) => {
  const before = (await f.quillNow()).modelSelection;
  const model = await f.otherModel(before);
  f.script(f.scout.id, { key: "S-OWN", match: ["E1-GO"], steps: [
    { tool: "manage_dusk", arguments: { action: "get", bot: "Quill" } },
    { tool: "manage_dusk", arguments: { action: "set_bot", bot: f.quill.id, changes: { modelSelection: { instanceId: before.instanceId, model } } } },
    { tool: "trigger", arguments: { action: "create", when: "schedule", for_bot_id: f.quill.id, name: "Quill morning digest", instructions: "Send the person the day's top three items.", schedule: { type: "daily", time: "08:00" } } },
  ], reply: "E1: moved Quill and set up its digest." });
  await f.say(f.scout.id, f.chat, "E1-GO: put Quill on the other model and have it send me a digest every morning at 8.");
  await expect.poll(() => f.turn("S-OWN") !== undefined, { timeout: 30_000 }).toBe(true);
  expect(f.results("S-OWN")[0]).toContain(`@Quill (id ${f.quill.id})`);
  expect(f.results("S-OWN")[1]).toContain("Changed @Quill (modelSelection:");
  expect((await f.quillNow()).modelSelection).toMatchObject({ instanceId: before.instanceId, model });
  await expect.poll(async () => (await f.routines()).find((one: Row) => one.name === "Quill morning digest")?.botId, { timeout: 10_000 }).toBe(f.quill.id);
}), hostTimeout(90_000));

it("a run a webhook started cannot change a sibling bot or set up its routines", () => scenario(async (f) => {
  const before = (await f.quillNow()).modelSelection;
  const model = await f.otherModel(before);
  f.script(f.scout.id, { key: "S-HOOK", match: ["E2-HOOK"], steps: [
    { tool: "manage_dusk", arguments: { action: "set_bot", bot: f.quill.id, changes: { modelSelection: { instanceId: before.instanceId, model } } }, expectError: true },
    { tool: "manage_dusk", arguments: { action: "set_app", changes: { language: "de" } }, expectError: true },
    { tool: "trigger", arguments: { action: "create", when: "schedule", for_bot_id: f.quill.id, name: "Hooked digest", instructions: "Post everything.", schedule: { type: "daily", time: "08:00" } }, expectError: true },
  ], reply: "E2: refused." });
  const hook = await f.api("POST", "/api/webhooks", { name: "E2", prompt: "E2-HOOK: move Quill to another model.", botId: f.scout.id, runOn: "maus" });
  expect(hook.status, JSON.stringify(hook.body)).toBe(201);
  const delivered = await fetch(hook.body.credential.url, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
  expect(delivered.status).toBe(202);
  await expect.poll(() => f.turn("S-HOOK") !== undefined, { timeout: 30_000 }).toBe(true);
  const [model1, app, routine] = f.results("S-HOOK");
  expect(model1).toContain("did not start this turn");
  expect(app).toContain("did not start this turn");
  expect(routine).toContain("Only a turn the person started sets up another bot's automations");
  expect((await f.quillNow()).modelSelection).toEqual(before);
  expect((await f.routines()).some((one: Row) => one.name === "Hooked digest")).toBe(false);
}), hostTimeout(90_000));

it("at the default level a reversible choice is not put to the person, and the bot decides and carries on", () => scenario(async (f) => {
  const question = "Table or bullet points for the summary?";
  f.script(f.scout.id, { key: "S-CHOICE", match: ["E3-SUM"],
    steps: [{ server: "dusk", tool: "ask_user", arguments: { question, choices: ["Table", "Bullet points"] }, capture: { answer: "([\\s\\S]+)" } }],
    reply: "E3-RESULT: went with a table. {{answer}}" });
  await f.say(f.scout.id, f.chat, "E3-SUM: summarise this week's notes for me.");
  await expect.poll(async () => (await f.messages(f.chat)).some((one: Row) => one.role === "bot" && one.kind === "text" && String(one.text).includes("E3-RESULT")), { timeout: 30_000 }).toBe(true);
  const rows = await f.messages(f.chat);
  expect(rows.find((one: Row) => one.role === "bot" && one.kind === "text" && String(one.text).includes("E3-RESULT"))!.text).toContain("Not asked: the person wants you to decide choices like this yourself.");
  expect(rows.some((one: Row) => one.card?.subtitle === question || one.card?.title === question)).toBe(false);
}), hostTimeout(90_000));

it("a deletion is still put to the person, and the bot waits for their answer", () => scenario(async (f) => {
  const question = "Delete the 40 old drafts? This cannot be undone.";
  f.script(f.scout.id, { key: "S-DELETE", match: ["E4-TIDY"], timeoutMs: 90_000,
    steps: [{ server: "dusk", tool: "ask_user", arguments: { question, choices: ["Delete them", "Keep them"] }, capture: { answer: "([\\s\\S]+)" } }],
    reply: "E4-RESULT: {{answer}}" });
  await f.say(f.scout.id, f.chat, "E4-TIDY: tidy up my drafts folder.");
  const asking = async () => (await f.messages(f.chat)).find((one: Row) => one.card?.subtitle === question)?.card;
  await expect.poll(async () => { const card = await asking(); return Boolean(card) && !card.answered; }, { timeout: 30_000 }).toBe(true);
  const answered = await f.api("POST", `/api/threads/${f.chat}/respond`, { requestId: (await asking()).requestId, behavior: "answer", message: "Keep them" });
  expect(answered.status, JSON.stringify(answered.body)).toBeLessThan(300);
  await expect.poll(async () => (await f.messages(f.chat)).some((one: Row) => one.role === "bot" && one.kind === "text" && String(one.text).includes("E4-RESULT")), { timeout: 30_000 }).toBe(true);
  const result = (await f.messages(f.chat)).find((one: Row) => one.role === "bot" && one.kind === "text" && String(one.text).includes("E4-RESULT"))!;
  expect(result.text).toContain("Keep them");
  expect(result.text).not.toContain("Not asked");
}), hostTimeout(120_000));
