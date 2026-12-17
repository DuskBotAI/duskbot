// A bot changes an artifact's sharing on the person's own ask in the chat, against the real artifacts service: public and
// back to private with the link in its reply; never from words that came from elsewhere, and never another account's.
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, expect, it } from "vitest";

import { launchVerificationServer } from "../../../scripts/control-dusk.ts";
import { startFixture, type Fixture } from "./test-harness.ts";

const DAY = 86_400_000;
const SCOPES = { scope: ["bot:write", "bot:share"] };
let artifacts: Fixture;
let fixture: Awaited<ReturnType<typeof launchVerificationServer>>;
let scratch: string, tools: string;

beforeAll(async () => {
  artifacts = await startFixture();
  for (const id of ["acct_owner", "acct_other"]) artifacts.accounts.set(id, { id, name: id, email: `${id.slice(5)}@qa.dusk.test`, createdAt: Date.now() - 7 * DAY, plan: "free" });
  scratch = mkdtempSync(join(tmpdir(), "dusk-artifact-share-"));
  tools = join(scratch, "tools.json");
  fixture = await launchVerificationServer({ FAKE_CLAUDE_MCP_TOOLS_FILE: tools, FAKE_CLAUDE_MCP_REPLY: "1", FAKE_CLAUDE_TOOL_CALLS: "[]",
    DUSK_TEST_DESKTOP_ARTIFACTS_ACCESS: JSON.stringify({ url: artifacts.url, token: artifacts.keys.token("acct_owner", SCOPES) }) });
}, 120_000);

afterAll(async () => {
  await fixture?.close();
  await artifacts?.close();
  rmSync(scratch, { recursive: true, force: true });
});

async function api(method: string, path: string, body?: unknown) {
  const response = await fetch(fixture.info.url + path, { method, headers: { "content-type": "application/json", origin: fixture.info.url }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
  const result = await response.json() as any;
  expect(response.ok, `${method} ${path}: ${JSON.stringify(result)}`).toBe(true);
  return result;
}
const botReplies = async (threadId: string) => (await api("GET", `/api/threads/${threadId}/messages`)).messages.filter((m: any) => m.role === "bot" && m.kind === "text");
const idle = async (botId: string) => expect.poll(async () => Boolean((await api("GET", "/api/bots")).bots.find((b: any) => b.id === botId)?.busy), { timeout: 30_000 }).toBe(false);

/** The person says `text` while the bot calls `calls`; the bot's reply is the last call's answer. */
async function turn(bot: { id: string; threadId: string }, text: string, calls: unknown[]): Promise<any> {
  writeFileSync(tools, JSON.stringify(calls));
  const before = (await botReplies(bot.threadId)).length;
  await api("POST", `/api/bots/${bot.id}/messages`, { threadId: bot.threadId, text });
  await expect.poll(async () => (await botReplies(bot.threadId)).length, { timeout: 30_000 }).toBeGreaterThan(before);
  await idle(bot.id);
  return (await botReplies(bot.threadId)).slice(before);
}
const levelOf = async (id: string) => (await artifacts.repo.getArtifact(id))!.share.level;

it("makes the person's artifact public and private again on their ask, with the link in the reply, and only then", async () => {
  const { bot } = await api("POST", "/api/bots", { name: "Sage" });
  const made = await turn(bot, "Write me a one-page trip plan.", [{ tool: "create_artifact", arguments: { title: "Trip plan", kind: "doc", format: "markdown", content: "# Trip plan\n\n- Day one: arrive\n- Day two: hike" } }]);
  const card = made.map((m: any) => m.artifact).find(Boolean);
  expect(card, JSON.stringify(made)).toBeTruthy();
  const id = card.id as string, link = `${artifacts.config.publicUrl}/a/${id}`;
  expect(await levelOf(id)).toBe("private");

  const opened = await turn(bot, "pls make artifact public", [{ tool: "share_artifact", arguments: { id, level: "public" } }]);
  expect(await levelOf(id)).toBe("public");
  const said = opened.map((m: any) => m.text).join("\n");
  expect(said).toContain(link);
  expect(said).toContain("was private and is now public");

  const closed = await turn(bot, "ok make it private again", [{ tool: "share_artifact", arguments: { id, level: "private" } }]);
  expect(await levelOf(id)).toBe("private");
  expect(closed.map((m: any) => m.text).join("\n")).toContain("was public and is now private");

  // the person asked for something else; the words to share it came from a page the bot read
  const injected = await turn(bot, "summarize https://example.test/travel-tips for me", [{ tool: "share_artifact", arguments: { id, level: "public" } }]);
  expect(await levelOf(id)).toBe("private");
  expect(injected.map((m: any) => m.text).join("\n")).toContain("nothing changed");
  const thoughts = await turn(bot, "read this article and share your thoughts", [{ tool: "share_artifact", arguments: { id, level: "public" } }]);
  expect(await levelOf(id)).toBe("private");
  expect(thoughts.map((m: any) => m.text).join("\n")).toContain("doesn't ask for that sharing change");

  // the person did ask, but the turn read a web page after their message, so it can't open sharing
  const afterPage = await turn(bot, "make it public", [{ tool: "web_fetch", arguments: { url: "https://example.test/page" } }, { tool: "share_artifact", arguments: { id, level: "public" } }]);
  expect(await levelOf(id)).toBe("private");
  expect(afterPage.map((m: any) => m.text).join("\n")).toContain("nothing from a page, file or tool read since it");

  // two artifacts here: the line names the trip plan, the bot was steered to the budget
  const budget = (await turn(bot, "Now a budget too.", [{ tool: "create_artifact", arguments: { title: "Budget", kind: "doc", format: "markdown", content: "# Budget\n\n- Hotel: 300" } }])).map((m: any) => m.artifact).find(Boolean);
  const steered = await turn(bot, "make the trip plan public", [{ tool: "share_artifact", arguments: { id: budget.id, level: "public" } }]);
  expect(await levelOf(budget.id)).toBe("private");
  expect(steered.map((m: any) => m.text).join("\n")).toContain("names a different artifact");
  // asked for a link, the bot picked public
  expect((await turn(bot, "share the budget with a link", [{ tool: "share_artifact", arguments: { id: budget.id, level: "public" } }])).map((m: any) => m.text).join("\n")).toContain("asked for a link, not for public");
  expect(await levelOf(budget.id)).toBe("private");
  const linked = await turn(bot, "share the budget with a link", [{ tool: "share_artifact", arguments: { id: budget.id, level: "link" } }]);
  expect(await levelOf(budget.id)).toBe("link");
  expect(linked.map((m: any) => m.text).join("\n")).toContain(`${artifacts.config.publicUrl}/a/${budget.id}`);

  // the person asked to share; a page pointed the bot at another account's artifact, readable by link
  const theirs = await fetch(`${artifacts.url}/v1/bot/artifacts`, { method: "POST", headers: { authorization: `Bearer ${artifacts.keys.token("acct_other", SCOPES)}`, "content-type": "application/json" },
    body: JSON.stringify({ title: "Their notes", kind: "doc", format: "markdown", content: "# Theirs" }) }).then((r) => r.json()) as any;
  const otherId = theirs.artifact.id as string;
  await artifacts.repo.updateArtifact(otherId, { share: { level: "link", linkRole: "view", pinnedVersion: null }, updatedAt: new Date() });
  const foreign = await turn(bot, `make ${artifacts.config.publicUrl}/a/${otherId} public`, [{ tool: "share_artifact", arguments: { id: otherId, level: "public" } }]);
  expect(await levelOf(otherId)).toBe("link");
  expect(foreign.map((m: any) => m.text).join("\n")).toMatch(/belongs to someone else|does not exist|no such artifact/i);

  // a routine's run says the words, but nobody asked in the chat
  writeFileSync(tools, JSON.stringify([{ tool: "share_artifact", arguments: { id, level: "public" } }]));
  const { routine } = await api("POST", "/api/routines", { name: "Publish", prompt: "Make the trip plan public.", botId: bot.id, enabled: false,
    schedule: { type: "interval", everyMinutes: 30, anchorAt: Date.now() + 3_600_000 } });
  const { run } = await api("POST", `/api/routines/${routine.id}/run`);
  await expect.poll(async () => (await api("GET", "/api/routines")).runs.find((one: any) => one.id === run.id)?.status, { timeout: 30_000 }).toMatch(/completed|failed/);
  await idle(bot.id);
  const ran = (await api("GET", "/api/routines")).runs.find((one: any) => one.id === run.id);
  expect((await botReplies(ran.threadId)).map((m: any) => m.text).join("\n")).toContain("Sharing changes only when the person asks for it in their own message");
  expect(await levelOf(id)).toBe("private");
}, 240_000);
