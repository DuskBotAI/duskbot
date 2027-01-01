import { describe, expect, it } from "vitest";

import type { AppTrigger } from "@/lib/app-triggers";
import type { Routine, RoutineRun } from "@/lib/routines";
import type { WebhookTrigger } from "@/lib/webhooks";

import { automationNeedingYou } from "./SidebarFooterNav";

const NOW = Date.parse("2026-12-28T04:00:00Z");

const baseRoutine: Routine = {
  id: "r-daily",
  name: "Daily check",
  prompt: "Check updates",
  target: "bot",
  botId: "bot-a",
  runOn: "maus",
  enabled: true,
  schedule: { type: "daily", time: "09:00", weekdays: [1, 2, 3, 4, 5] },
  durationMinutes: 15,
  nextRunAt: NOW + 3_600_000,
  createdAt: NOW - 86_400_000,
  updatedAt: NOW - 86_400_000,
};

const onceRoutine = (id: string, at: number, overrides: Partial<Routine> = {}): Routine => ({
  ...baseRoutine,
  id,
  name: id,
  enabled: at > NOW,
  schedule: { type: "once", at },
  nextRunAt: at > NOW ? at : null,
  ...overrides,
});

const runFor = (id: string, routineId: string, status: RoutineRun["status"], overrides: Partial<RoutineRun> = {}): RoutineRun => ({
  id,
  routineId,
  routineName: routineId,
  target: "bot",
  botId: "bot-a",
  runOn: "maus",
  scheduledFor: NOW - 60_000,
  status,
  manual: false,
  createdAt: NOW - 60_000,
  ...overrides,
});

const appTrigger = (overrides: Partial<AppTrigger> = {}): AppTrigger => ({
  id: "app-1",
  name: "New email",
  botId: "bot-b",
  prompt: "Summarize mail",
  runOn: "maus",
  enabled: true,
  app: "gmail",
  appName: "Gmail",
  event: "GMAIL_NEW_GMAIL_MESSAGE",
  eventName: "New email",
  delivery: "poll",
  accountId: "acc-1",
  config: {},
  remote: { state: "active" },
  received: 0,
  filtered: 0,
  createdAt: NOW - 86_400_000,
  updatedAt: NOW - 86_400_000,
  ...overrides,
});

const webhook = (overrides: Partial<WebhookTrigger> = {}): WebhookTrigger => ({
  id: "wh-1",
  endpointId: "ep-1",
  name: "Deploy hook",
  botId: "bot-a",
  prompt: "Handle deploy",
  runOn: "maus",
  enabled: true,
  deliveryCount: 0,
  eventTypes: [],
  createdAt: NOW - 86_400_000,
  updatedAt: NOW - 86_400_000,
  ...overrides,
});

describe("automationNeedingYou", () => {
  it("ignores a passed one-time routine whose run was missed or failed unseen (matching BotRoutines)", () => {
    const missedOnce = onceRoutine("once-missed", NOW - 3_600_000);
    const failedOnce = onceRoutine("once-failed", NOW - 7_200_000);
    const result = automationNeedingYou({
      routines: [missedOnce, failedOnce],
      webhooks: [],
      appTriggers: [],
      runs: [
        runFor("run-1", missedOnce.id, "missed", { error: "This computer was offline for more than 12 hours after the scheduled time" }),
        runFor("run-2", failedOnce.id, "failed", { error: "Provider error" }),
      ],
      bots: [{ id: "bot-a" }],
      now: NOW,
    });
    expect(result).toBeNull();
  });

  it("skips a passed missed one-time routine and surfaces a visible routine or app trigger that actually needs you", () => {
    const missedOnce = onceRoutine("once-missed", NOW - 3_600_000);
    const recurring = { ...baseRoutine, id: "r-daily", botId: "bot-b" };
    const result = automationNeedingYou({
      routines: [missedOnce, recurring],
      webhooks: [],
      appTriggers: [],
      runs: [
        runFor("run-1", missedOnce.id, "missed"),
        runFor("run-2", recurring.id, "failed", { botId: "bot-b" }),
      ],
      bots: [{ id: "bot-a" }, { id: "bot-b" }],
      now: NOW,
    });
    expect(result).toEqual({ kind: "schedule", id: "r-daily", botId: "bot-b" });

    const fallbackApp = automationNeedingYou({
      routines: [missedOnce],
      webhooks: [],
      appTriggers: [appTrigger({ problem: { kind: "reconnect", at: NOW - 60_000 } })],
      runs: [runFor("run-1", missedOnce.id, "missed")],
      bots: [{ id: "bot-a" }, { id: "bot-b" }],
      now: NOW,
    });
    expect(fallbackApp).toEqual({ kind: "app", id: "app-1", botId: "bot-b" });
  });

  it("still flags a one-time routine that is still upcoming or has an active run, and clears once seen", () => {
    const upcoming = onceRoutine("once-future", NOW + 3_600_000);
    expect(automationNeedingYou({
      routines: [upcoming],
      webhooks: [],
      appTriggers: [],
      runs: [runFor("run-1", upcoming.id, "failed", { manual: true })],
      bots: [{ id: "bot-a" }],
      now: NOW,
    })).toEqual({ kind: "schedule", id: "once-future", botId: "bot-a" });

    const retrying = onceRoutine("once-retrying", NOW - 60_000);
    expect(automationNeedingYou({
      routines: [retrying],
      webhooks: [],
      appTriggers: [],
      runs: [
        runFor("run-1", retrying.id, "failed"),
        runFor("run-2", retrying.id, "running", { createdAt: NOW - 10_000 }),
      ],
      bots: [{ id: "bot-a" }],
      now: NOW,
    })).toEqual({ kind: "schedule", id: "once-retrying", botId: "bot-a" });

    expect(automationNeedingYou({
      routines: [baseRoutine],
      webhooks: [],
      appTriggers: [],
      runs: [runFor("run-1", baseRoutine.id, "missed", { seenAt: NOW })],
      bots: [{ id: "bot-a" }],
      now: NOW,
    })).toBeNull();
  });

  it("omits webhooks when routinesOnly is true and ignores deleted bots", () => {
    const wh = webhook();
    expect(automationNeedingYou({
      routines: [],
      webhooks: [wh],
      appTriggers: [],
      runs: [runFor("run-wh", wh.id, "failed")],
      bots: [{ id: "bot-a" }],
      routinesOnly: true,
      now: NOW,
    })).toBeNull();

    expect(automationNeedingYou({
      routines: [baseRoutine],
      webhooks: [wh],
      appTriggers: [],
      runs: [runFor("run-r", baseRoutine.id, "failed"), runFor("run-wh", wh.id, "failed")],
      bots: [],
      routinesOnly: false,
      now: NOW,
    })).toBeNull();
  });
});
