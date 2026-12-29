import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { launchVerificationServer, type VerificationServer } from "../scripts/control-dusk.ts";
import { fixtureApi } from "../scripts/testing/preview-fixture.ts";
import { createTeamVpsFixture } from "../scripts/testing/team-vps-fixture.ts";

it.skipIf(process.platform === "win32")("a bot's browser on a shared computer reads as asleep until the person opens it, then gets its screen", async () => {
  const vps = await createTeamVpsFixture({ screens: true });
  let fixture: VerificationServer | undefined;
  try {
    fixture = await launchVerificationServer({}, undefined, vps.localVm);
    const api = fixtureApi(fixture.info.url);
    await api("PUT", "/api/config", { vps: { sshAlias: "fixture-vps", mode: "shared", independentScreens: true, idleTimeoutMinutes: 0 } });
    const bot = (await api("POST", "/api/bots", { name: "Phone view", settings: { computer: "cloud" } })).bot;
    const live = async (query = "") => {
      const response = await fetch(`${fixture!.info.url}/api/bots/${bot.id}/browser/live${query}`, { signal: AbortSignal.timeout(30_000) });
      const reader = response.body!.getReader();
      const { value } = await reader.read();
      await reader.cancel().catch(() => undefined);
      return new TextDecoder().decode(value);
    };
    expect(await live()).toContain('"asleep":true');
    expect((await api("GET", `/api/bots/${bot.id}/computer`)).viewerKey ?? "unallocated").toBe("unallocated");
    await live("?wake=1");
    expect((await api("GET", `/api/bots/${bot.id}/computer`)).viewerKey).toMatch(/^(?!unallocated)/);
    expect(readFileSync(fixture.info.logPath, "utf8")).not.toContain("unhandled error on GET");
  } finally {
    await fixture?.close();
    await vps.close();
  }
}, 90_000);
