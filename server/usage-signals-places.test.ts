import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { parseSettingsListing, syncSettings } from "../electron/settings-sync.mjs";
import type { ReportAnswer } from "../shared/dashboard-protocol.ts";
import type { AppConfig } from "./config.ts";
import { choiceAnswered, choiceSent } from "./dashboard-reporter.ts";
import { createSettingsSync } from "./settings-sync.ts";
import { createUsageSignalsSwitch } from "./usage-signals-switch.ts";

// the account keeps the last opt-out any report carried and answers every report with it
describe("help improve dusk bot across the person's places", () => {
  const dirs: string[] = [];
  afterEach(() => { for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true }); });

  function world() {
    let clock = 1_000;
    const account = { optOut: false, carried: [] as Array<{ from: string; optOut: boolean }> };
    function place(name: string, kind: "local" | "cloud" | "server", linked = true) {
      const dir = mkdtempSync(join(tmpdir(), `usage-place-${name}-`)); dirs.push(dir);
      const sw = createUsageSignalsSwitch(dir, {});
      const sync = createSettingsSync({ dataDir: dir, config: () => ({}) as AppConfig, saveConfig: async () => ({ ok: true }), place: { id: name, label: name }, now: () => clock,
        usageSignals: { get: () => sw.setting(), set: (enabled) => sw.set({ enabled }), account: () => sw.signedIn() } });
      /** the Settings switch: the route saves it, then tells settings sync (onUsageChoice) */
      const click = (enabled: boolean) => { sw.set({ enabled }); sync.touch(); };
      /** a report leaves now and lands when the returned function is called */
      const report = () => {
        if (!linked) return () => {};
        const sent = { optOut: sw.pending(), notes: sw.notesPending() };
        return () => {
          if (sent.optOut !== null) { account.optOut = sent.optOut; account.carried.push({ from: name, optOut: sent.optOut }); }
          choiceSent(sw, sent);
          choiceAnswered(sw, { v: 1, watching: false, nextReportMs: 180_000, commands: [], usageOptOut: account.optOut, usageAsk: false } as ReportAnswer);
        };
      };
      const client = {
        list: async () => parseSettingsListing(JSON.parse(JSON.stringify(sync.list()))),
        values: async (keys: string[]) => sync.values(keys, true),
        put: async (key: string, value: unknown, at: number) => {
          const done = await sync.put(key, value, at);
          if (!done.ok) throw Object.assign(new Error(done.error), { status: done.status });
          return { ok: true };
        },
      };
      return { sw, click, report, entry: { key: name, kind, label: name, client } };
    }
    return { account, place, tick: (ms: number) => { clock += ms; } };
  }
  const pass = (...places: Array<{ entry: Parameters<typeof syncSettings>[0][number] }>) => syncSettings(places.map((one) => one.entry));
  const on = (one: { sw: { choice(): { enabled: boolean } } }) => one.sw.choice().enabled;

  it("keeps the person's last click when they turn it off and on again quickly", async () => {
    const { account, place, tick } = world();
    const desktop = place("desktop", "local"), cloud = place("cloud", "cloud");
    desktop.report()(); cloud.report()();
    await pass(desktop, cloud);
    expect([on(desktop), on(cloud), account.optOut]).toEqual([true, true, false]);

    tick(1_000); desktop.click(false); desktop.report()();
    await pass(desktop, cloud);
    // the cloud's next report leaves now and is slow to land
    const cloudReport = cloud.report();
    tick(1_000); desktop.click(true); desktop.report()();
    cloudReport();
    // the desktop's next routine report, and the next pass of settings sync
    desktop.report()();
    tick(1_000); await pass(desktop, cloud);
    for (let round = 0; round < 3; round++) { cloud.report()(); desktop.report()(); tick(1_000); await pass(desktop, cloud); }

    expect([on(desktop), on(cloud), account.optOut]).toEqual([true, true, false]);
    expect(account.carried.filter((one) => one.from === "cloud")).toEqual([]);
  });

  it("a change the account brought in late never outranks a newer click at another place", async () => {
    const { account, place, tick } = world();
    const desktop = place("desktop", "local"), cloud = place("cloud", "cloud");
    desktop.report()(); cloud.report()();
    await pass(desktop, cloud);
    tick(1_000); desktop.click(false); desktop.report()();
    // the cloud hears "off" from the account, but settings sync only looks after the person turned it on again
    cloud.report()();
    tick(1_000); desktop.click(true); desktop.report()();
    tick(1_000); await pass(desktop, cloud);
    desktop.report()(); cloud.report()(); await pass(desktop, cloud);
    expect([on(desktop), on(cloud), account.optOut]).toEqual([true, true, false]);
  });

  it("still brings a place that is not linked to the account level with the person's places", async () => {
    const { place, tick } = world();
    const desktop = place("desktop", "local"), server = place("server", "server", false);
    desktop.report()();
    await pass(desktop, server);
    tick(1_000); desktop.click(false); desktop.report()();
    await pass(desktop, server);
    expect(server.sw.setting()).toBe(false);
  });
});
