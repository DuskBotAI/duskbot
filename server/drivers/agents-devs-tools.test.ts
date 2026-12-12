import { expect, it } from "vitest";

import type { ToolCallContext } from "./agents-call.ts";
import { callDevsTool, DEVS_REPORT_PATH } from "./agents-devs-tools.ts";

it("passes the @devs message's ref on to the server with the report, trimmed, and leaves out empty fields", async () => {
  const posted: Array<{ path: string; body: unknown }> = [];
  const client = { apiResponse: async (path: string, init: { body: string }) => { posted.push({ path, body: JSON.parse(init.body) }); return { ok: true, body: { text: "Sent." } }; } };
  const context = { botId: "scout", threadId: "scout-main", depth: 0, externalRuntime: false, client } as unknown as ToolCallContext;
  expect(await callDevsTool("report_bug", { message: " 7f9c2a10-0000-4000-8000-000000000001 ", went_wrong: "Pictures never load", you_saw: "", steps: "1. Attach" }, context))
    .toEqual({ text: "Sent." });
  await callDevsTool("report_bug", { went_wrong: "Pictures never load" }, context);
  expect(posted).toEqual([
    { path: DEVS_REPORT_PATH, body: { went_wrong: "Pictures never load", message: "7f9c2a10-0000-4000-8000-000000000001", steps: "1. Attach" } },
    { path: DEVS_REPORT_PATH, body: { went_wrong: "Pictures never load" } },
  ]);
});
