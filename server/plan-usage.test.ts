import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, normalize } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  clearPlanUsageCache,
  fetchPlanUsage,
  fileCredentialReader,
  loadPlanUsage,
  parseAntigravityCliUsage,
  parseClaudeUsage,
  parseCodexUsage,
  parseCursorDashboardUsage,
  parseCursorUsage,
  parseGrokUsage,
  parseOpenCodeUsage,
  planAccountsFromInstances,
  type PlanAccount,
  type PlanFetch,
  type PlanResponse,
} from "./plan-usage.ts";
import type { AntigravityUsageRead, AntigravityUsageReader } from "./drivers/antigravity-usage.ts";
import { asciiJson, codexKeychainItem, codexUsesKeyring, readCursorStateDb, readOpenCodeGoDbKey, renewClaudeToken } from "./plan-usage-renewal.ts";
import { DatabaseSync } from "node:sqlite";

const SECRET = "plan-usage-fixture-secret";
// Recorded from Antigravity CLI 1.5.22 `agy usage --json` on a signed-in personal account (no account details in it).
const AGY_NOW = Date.parse("2026-12-03T10:00:00Z");
const AGY_USAGE_FREE = {
  conversation_id: "",
  status: "SUCCESS",
  response: "Gemini Models\tWeekly Limit Remaining\t100%\t2026-12-10T07:14:16Z\nGemini Models\tFive Hour Limit Remaining\t100%\t2026-12-03T12:14:16Z\n",
  duration_seconds: 0,
  num_turns: 0,
  usage: { input_tokens: 0, output_tokens: 0, thinking_tokens: 0, cache_read_tokens: 0, total_tokens: 0 },
  command: {
    name: "usage",
    data: {
      description: "Within each group, models share a weekly limit and a 5-hour limit.",
      groups: [{
        name: "Gemini Models",
        description: "Models within this group: Gemini 4 Hydrogen",
        buckets: [
          { id: "gemini-weekly", name: "Weekly Limit Remaining", window: "weekly", remaining_fraction: 1, reset_time: "2026-12-10T07:14:16Z" },
          { id: "gemini-5h", name: "Five Hour Limit Remaining", window: "5h", remaining_fraction: 1, reset_time: "2026-12-03T12:14:16Z" },
        ],
      }],
    },
  },
};
// The same shape with a paid plan's extra groups; the 3p and Argon group and bucket names are not recorded output.
const AGY_USAGE_PRO = {
  ...AGY_USAGE_FREE,
  response: "Claude and GPT Models\tFive Hour Limit Remaining\t0%\t2026-12-03T13:00:00Z\n",
  command: {
    name: "usage",
    data: {
      groups: [
        { name: "Claude and GPT Models", buckets: [
          { id: "3p-5h", name: "Five Hour Limit Remaining", window: "5h", reset_time: "2026-12-03T13:00:00Z" },
          { id: "3p-weekly", name: "Weekly Limit Remaining", window: "weekly", remaining_fraction: 0.4, reset_time: "1970-01-01T00:00:00Z" },
        ] },
        { name: "Gemini Models", buckets: [
          { id: "gemini-weekly", name: "Weekly Limit Remaining", window: "weekly", remaining_fraction: 0.7, reset_time: "2026-12-10T07:14:16Z" },
          { id: "gemini-5h", name: "Five Hour Limit Remaining", window: "5h", remaining_fraction: 0.8, reset_time: "2026-12-03T12:14:16Z" },
        ] },
        { name: "Gemini 4 Argon", buckets: [
          { id: "argon-weekly", name: "Weekly Limit Remaining", window: "weekly", remaining_fraction: 0.5, reset_time: "2026-12-10T07:14:16Z" },
        ] },
      ],
    },
  },
};
const NOW = 1_800_000_000_000;
const tempDirs: string[] = [];

beforeEach(() => {
  clearPlanUsageCache();
});

afterEach(() => {
  for (const dir of tempDirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function makeTempDir(prefix: string): string {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

function makeJwt(payload: Record<string, unknown>): string {
  const head = Buffer.from(JSON.stringify({ alg: "RS256", typ: "JWT" })).toString("base64url");
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${head}.${body}.sig`;
}

function jsonResponse(body: unknown, status = 200, headers?: Record<string, string>): PlanResponse {
  const lower = Object.fromEntries(Object.entries(headers ?? {}).map(([k, v]) => [k.toLowerCase(), v]));
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: (name: string) => lower[name.toLowerCase()] ?? null },
    text: async () => (typeof body === "string" ? body : JSON.stringify(body)),
  };
}

function account(driver: PlanAccount["driver"], extras: Partial<PlanAccount> = {}): PlanAccount {
  const names: Record<PlanAccount["driver"], string> = {
    claude: "Claude",
    codex: "Codex",
    grok: "Grok",
    antigravity: "Antigravity",
    cursor: "Cursor",
    opencode: "OpenCode Go",
  };
  return {
    id: driver,
    name: names[driver],
    driver,
    environment: {},
    ...extras,
  };
}

describe("plan usage parsers", () => {
  describe("a Claude budget in money", () => {
    const enterprise = {
      five_hour: null,
      seven_day: null,
      spend: { enabled: true, used: { amount_minor: 4_631, currency: "USD", exponent: 2 }, limit: { amount_minor: 50_000, currency: "USD", exponent: 2 }, percent: 9 },
      extra_usage: { is_enabled: true, used_credits: 4_631, monthly_limit: 50_000, utilization: 9.262, currency: "USD", decimal_places: 2 },
    };
    const line = (label: string, used: number, spend?: object) => ({ label, usedPercent: expect.closeTo(used, 2), remainingPercent: expect.closeTo(100 - used, 2), resetsAt: null, ...(spend ? { spend } : {}) });

    it("shows an Enterprise seat's monthly spend with its amounts, once", () => {
      const parsed = parseClaudeUsage(enterprise);
      expect(parsed.extra).toEqual([line("Monthly spend", 9.262, { usedMinor: 4_631, limitMinor: 50_000, currency: "USD", exponent: 2 })]);
      expect(parsed.fiveHour.available).toBe(false);
      expect(parsed.weekly.available).toBe(false);
    });

    it("reads the budget from extra usage when the spend block is missing, off or its money does not add up", () => {
      const fallback = line("Monthly spend", 9.262, { usedMinor: 4_631, limitMinor: 50_000, currency: "USD", exponent: 2 });
      expect(parseClaudeUsage({ extra_usage: enterprise.extra_usage }).extra).toEqual([fallback]);
      expect(parseClaudeUsage({ ...enterprise, spend: { ...enterprise.spend, enabled: false } }).extra).toEqual([fallback]);
      const unmatched = { ...enterprise.spend, used: { amount_minor: 9_000, currency: "USD", exponent: 2 } };
      expect(parseClaudeUsage({ ...enterprise, spend: { ...unmatched, limit: { amount_minor: 50_000, currency: "EUR", exponent: 2 } } }).extra).toEqual([fallback]);
      expect(parseClaudeUsage({ ...enterprise, spend: { ...unmatched, limit: { amount_minor: 50_000, currency: "USD", exponent: 3 } } }).extra).toEqual([fallback]);
    });

    it("prefers the spend block over extra usage, and needs nothing else", () => {
      const spend = { ...enterprise.spend, used: { amount_minor: 25_000, currency: "USD", exponent: 2 } };
      const line50 = line("Monthly spend", 50, { usedMinor: 25_000, limitMinor: 50_000, currency: "USD", exponent: 2 });
      expect(parseClaudeUsage({ ...enterprise, spend }).extra).toEqual([line50]);
      expect(parseClaudeUsage({ spend }).extra).toEqual([line50]);
    });

    it("takes the digits from the currency when Claude does not say", () => {
      const { decimal_places: _digits, ...usd } = enterprise.extra_usage;
      expect(parseClaudeUsage({ extra_usage: usd }).extra[0]?.spend?.exponent).toBe(2);
      expect(parseClaudeUsage({ extra_usage: { ...usd, currency: "JPY" } }).extra[0]?.spend?.exponent).toBe(0);
    });

    it("keeps only the percent without usable amounts", () => {
      expect(parseClaudeUsage({ extra_usage: { is_enabled: true, utilization: 30, monthly_limit: null, used_credits: null } }).extra).toEqual([line("Monthly spend", 30)]);
      expect(parseClaudeUsage({ extra_usage: { is_enabled: true, utilization: 30, monthly_limit: 500, used_credits: 150, currency: "not money" } }).extra).toEqual([line("Monthly spend", 30)]);
      expect(parseClaudeUsage({ extra_usage: { is_enabled: true, utilization: 30, monthly_limit: 0, used_credits: 0, currency: "USD" } }).extra).toEqual([line("Monthly spend", 30)]);
    });

    it("calls it extra usage on a plan with rolling windows", () => {
      const parsed = parseClaudeUsage({ five_hour: { utilization: 10, resets_at: null }, seven_day: { utilization: 20, resets_at: null }, extra_usage: { is_enabled: true, used_credits: 500, monthly_limit: 1_000, utilization: 50, currency: "USD" } });
      expect(parsed.extra).toEqual([line("Extra Usage", 50, { usedMinor: 500, limitMinor: 1_000, currency: "USD", exponent: 2 })]);
    });

    it("shows nothing for a budget that is off", () => {
      expect(parseClaudeUsage({ extra_usage: { ...enterprise.extra_usage, is_enabled: false } }).extra).toEqual([]);
      expect(parseClaudeUsage({ spend: { ...enterprise.spend, enabled: false } }).extra).toEqual([]);
    });
  });

  it("turns Claude utilization into remaining percent and keeps opus as a model window", () => {
    const parsed = parseClaudeUsage({
      five_hour: { utilization: 25, resets_at: "2026-09-26T12:00:00.000Z" },
      seven_day: { utilization: 40, resets_at: "2026-10-03T00:00:00.000Z" },
      five_hour_opus: { utilization: 10, resets_at: "2026-09-26T12:00:00.000Z" },
      seven_day_opus: { utilization: 15, resets_at: "2026-10-03T00:00:00.000Z" },
      seven_day_sonnet: { utilization: 8, resets_at: "2026-10-03T00:00:00.000Z" },
      access_token: SECRET,
      claudeAiOauth: { accessToken: SECRET },
    });
    expect(parsed.fiveHour).toMatchObject({ available: true, usedPercent: 25, remainingPercent: 75, resetsAt: "2026-09-26T12:00:00.000Z" });
    expect(parsed.weekly).toMatchObject({ available: true, usedPercent: 40, remainingPercent: 60 });
    expect(parsed.extra).toEqual([]);
    expect(parsed.models).toEqual([
      {
        name: "Opus",
        windows: [
          expect.objectContaining({ label: "5-hour", usedPercent: 10, remainingPercent: 90 }),
          expect.objectContaining({ label: "Weekly", usedPercent: 15, remainingPercent: 85, resetsAt: "2026-10-03T00:00:00.000Z" }),
        ],
      },
      {
        name: "Sonnet",
        windows: [
          expect.objectContaining({ label: "Weekly", usedPercent: 8, remainingPercent: 92 }),
        ],
      },
    ]);
    expect(JSON.stringify(parsed)).not.toContain(SECRET);
  });

  it("keeps seven_day_oauth_apps on an extra line instead of a model row", () => {
    const parsed = parseClaudeUsage({
      seven_day_oauth_apps: { utilization: 12, resets_at: "2026-10-03T00:00:00.000Z" },
    });
    expect(parsed.extra).toEqual([
      expect.objectContaining({ label: "Oauth Apps", usedPercent: 12, remainingPercent: 88 }),
    ]);
    expect(parsed.models).toEqual([]);
  });

  it("classifies Codex windows by duration and does not stuff a 30-day window into weekly", () => {
    const parsed = parseCodexUsage({
      plan_type: "plus",
      access_token: SECRET,
      rate_limit: {
        primary_window: { used_percent: 10, limit_window_seconds: 18000, reset_at: 1_800_000_000 },
        secondary_window: { used_percent: 40, limit_window_seconds: 604800, reset_at: 1_800_000_000 },
      },
      additional_rate_limits: [
        { used_percent: 5, limit_window_seconds: 30 * 86400, reset_at: 1_800_000_000_000 },
      ],
    });
    expect(parsed.plan).toBe("plus");
    expect(parsed.fiveHour).toMatchObject({
      available: true,
      usedPercent: 10,
      remainingPercent: 90,
      resetsAt: new Date(1_800_000_000_000).toISOString(),
    });
    expect(parsed.weekly).toMatchObject({ available: true, usedPercent: 40, remainingPercent: 60 });
    expect(parsed.extra).toEqual([
      expect.objectContaining({
        label: "30-day",
        usedPercent: 5,
        remainingPercent: 95,
        resetsAt: new Date(1_800_000_000_000).toISOString(),
      }),
    ]);
    expect(parsed.models).toEqual([]);
    expect(JSON.stringify(parsed)).not.toContain(SECRET);
  });

  it("keeps Codex model windows separate from the account plan", () => {
    const parsed = parseCodexUsage({
      plan_type: "pro",
      rate_limit: {
        primary_window: { used_percent: 10, limit_window_seconds: 18000, reset_at: 1_800_000_000 },
        secondary_window: { used_percent: 40, limit_window_seconds: 604800, reset_at: 1_800_000_000 },
      },
      additional_rate_limits: [
        {
          limit_name: "GPT-5.3-Codex-Spark",
          rate_limit: {
            primary_window: { used_percent: 5, limit_window_seconds: 18000, reset_at: 1_800_000_000 },
            secondary_window: { used_percent: 12, limit_window_seconds: 604800, reset_at: 1_800_000_000 },
          },
        },
      ],
    });
    expect(parsed.fiveHour.usedPercent).toBe(10);
    expect(parsed.weekly.usedPercent).toBe(40);
    expect(parsed.models).toEqual([
      {
        name: "GPT-5.3-Codex-Spark",
        windows: [
          expect.objectContaining({ label: "5-hour", usedPercent: 5, remainingPercent: 95 }),
          expect.objectContaining({ label: "Weekly", usedPercent: 12, remainingPercent: 88 }),
        ],
      },
    ]);
  });

  it("reports Grok weekly credits without inventing a 5-hour window", () => {
    const parsed = parseGrokUsage(
      {
        access_token: SECRET,
        config: {
          creditUsagePercent: 8,
          currentPeriod: { type: "WEEK", start: "2026-09-26T00:00:00.000Z", end: "2026-10-03T00:00:00.000Z" },
          productUsage: [
            { product: "GrokBuild", usagePercent: 8 },
            { product: "GrokChat", usagePercent: 2 },
          ],
        },
      },
      {
        config: {
          onDemandCap: { val: 100 },
          onDemandUsed: { val: 40 },
          currentPeriod: { type: "MONTH", end: "2026-10-26T00:00:00.000Z" },
        },
      },
      { settings: { subscription_tier_display: "SuperGrok", access_token: SECRET } },
    );
    expect(parsed.plan).toBe("SuperGrok");
    expect(parsed.fiveHour).toEqual({ available: false, remainingPercent: null, usedPercent: null, resetsAt: null });
    expect(parsed.weekly).toMatchObject({
      available: true,
      usedPercent: 8,
      remainingPercent: 92,
      resetsAt: "2026-10-03T00:00:00.000Z",
    });
    expect(parsed.extra).toEqual([
      expect.objectContaining({ label: "Monthly", usedPercent: 40, remainingPercent: 60 }),
    ]);
    expect(parsed.models).toEqual([
      { name: "Grok Build", windows: [expect.objectContaining({ label: "Weekly", usedPercent: 8, remainingPercent: 92 })] },
      { name: "Grok Chat", windows: [expect.objectContaining({ label: "Weekly", usedPercent: 2, remainingPercent: 98 })] },
    ]);
    expect(JSON.stringify(parsed)).not.toContain(SECRET);
  });
});

describe("plan usage fetcher", () => {
  it("does not call fetch when the Claude token is expired", async () => {
    const fetchImpl = vi.fn<PlanFetch>();
    const configDir = join(tmpdir(), "dusk-plan-usage-claude");
    const reads: string[] = [];
    const report = await fetchPlanUsage([account("claude", { id: "work", name: "Work Claude", configDir })], {
      fetch: fetchImpl,
      now: () => NOW,
      credentials: fileCredentialReader({
        now: () => NOW,
        env: { HOME: tmpdir(), USERPROFILE: tmpdir() },
        readText: (path) => {
          reads.push(path);
          return JSON.stringify({ claudeAiOauth: { accessToken: SECRET, expiresAt: NOW - 60_000 } });
        },
      }),
    });
    expect(reads.map((path) => path.replaceAll("\\", "/"))).toEqual([
      `${configDir.replaceAll("\\", "/")}/.credentials.json`,
    ]);
    expect(fetchImpl).not.toHaveBeenCalled();
    expect(report.providers).toEqual([
      expect.objectContaining({ id: "work", name: "Work Claude", driver: "claude", ok: false, error: "Sign in again in Claude" }),
    ]);
    expect(JSON.stringify(report)).not.toContain(SECRET);
  });

  it("reads a Claude keychain token when the credentials file has none", async () => {
    const token = "claude-keychain-fixture-token";
    const fetchImpl = vi.fn<PlanFetch>(async () => jsonResponse({
      five_hour: { utilization: 25, resets_at: "2026-09-26T12:00:00.000Z" },
      seven_day: { utilization: 40, resets_at: "2026-10-03T00:00:00.000Z" },
    }));
    const services: string[] = [];
    const report = await fetchPlanUsage([account("claude")], {
      fetch: fetchImpl,
      now: () => NOW,
      credentials: fileCredentialReader({
        now: () => NOW,
        env: { HOME: tmpdir(), USERPROFILE: tmpdir() },
        readText: () => null,
        readClaudeKeychain: async (service) => {
          services.push(service);
          return service === "Claude Code-credentials"
            ? JSON.stringify({ claudeAiOauth: { accessToken: token } })
            : null;
        },
      }),
    });
    expect(services).toEqual(["Claude Code-credentials"]);
    expect(fetchImpl.mock.calls[0]?.[1].headers.Authorization).toBe(`Bearer ${token}`);
    expect(JSON.stringify(report)).not.toContain(token);
  });

  it("asks the keychain only for the custom config dir service", async () => {
    const token = "claude-keychain-other-token";
    const configDir = normalize(join(tmpdir(), "dusk-plan-usage-claude-other"));
    const suffixed = `Claude Code-credentials-${createHash("sha256").update(configDir).digest("hex").slice(0, 8)}`;
    const fetchImpl = vi.fn<PlanFetch>(async () => jsonResponse({
      five_hour: { utilization: 25, resets_at: "2026-09-26T12:00:00.000Z" },
      seven_day: { utilization: 40, resets_at: "2026-10-03T00:00:00.000Z" },
    }));
    const services: string[] = [];
    const report = await fetchPlanUsage([account("claude", { configDir })], {
      fetch: fetchImpl,
      now: () => NOW,
      credentials: fileCredentialReader({
        now: () => NOW,
        env: { HOME: tmpdir(), USERPROFILE: tmpdir() },
        readText: () => null,
        readClaudeKeychain: (service) => {
          services.push(service);
          return service === suffixed
            ? JSON.stringify({ claudeAiOauth: { accessToken: token } })
            : null;
        },
      }),
    });
    expect(services[0]).toBe(suffixed);
    expect(services).toEqual([suffixed]);
    expect(fetchImpl.mock.calls[0]?.[1].headers.Authorization).toBe(`Bearer ${token}`);
    expect(JSON.stringify(report)).not.toContain(token);
  });

  it("does not use the default Claude keychain login for a custom config dir", async () => {
    const defaultToken = "claude-keychain-default-token";
    const configDir = normalize(join(tmpdir(), "dusk-plan-usage-claude-custom"));
    const suffixed = `Claude Code-credentials-${createHash("sha256").update(configDir).digest("hex").slice(0, 8)}`;
    const fetchImpl = vi.fn<PlanFetch>(async () => jsonResponse({}));
    const services: string[] = [];
    const report = await fetchPlanUsage([account("claude", { id: "work", name: "Work Claude", configDir })], {
      fetch: fetchImpl,
      now: () => NOW,
      credentials: fileCredentialReader({
        now: () => NOW,
        env: { HOME: tmpdir(), USERPROFILE: tmpdir() },
        readText: () => null,
        readClaudeKeychain: (service) => {
          services.push(service);
          return service === "Claude Code-credentials"
            ? JSON.stringify({ claudeAiOauth: { accessToken: defaultToken } })
            : null;
        },
      }),
    });
    expect(services).toEqual([suffixed]);
    expect(fetchImpl).not.toHaveBeenCalled();
    expect(report.providers[0]).toMatchObject({ ok: false, error: "Sign in again in Claude" });
    expect(JSON.stringify(report)).not.toContain(defaultToken);
  });

  it("turns a 401 into ok:false without throwing and still returns the other provider", async () => {
    const fetchImpl = vi.fn<PlanFetch>(async (url) => {
      if (url.includes("anthropic.com")) return jsonResponse(SECRET, 401);
      return jsonResponse({
        rate_limit: {
          primary_window: { used_percent: 10, limit_window_seconds: 18000, reset_at: 1_800_000_000 },
          secondary_window: { used_percent: 40, limit_window_seconds: 604800, reset_at: 1_800_000_000 },
        },
      });
    });
    const report = await fetchPlanUsage(
      [account("claude"), account("codex")],
      {
        fetch: fetchImpl,
        now: () => NOW,
        credentials: {
          read: (entry) => ({ token: SECRET, accountId: entry.driver === "codex" ? "acct-1" : null, expired: false }),
        },
      },
    );
    expect(report.providers.map((provider) => [provider.driver, provider.ok, provider.error])).toEqual([
      ["claude", false, "Sign in again in Claude"],
      ["codex", true, null],
    ]);
    expect(report.providers[1]?.fiveHour.remainingPercent).toBe(90);
    expect(report.providers[1]?.weekly.remainingPercent).toBe(60);
    const codexCall = fetchImpl.mock.calls.find((call) => call[0].includes("chatgpt.com"));
    expect(codexCall?.[1].headers["ChatGPT-Account-Id"]).toBe("acct-1");
    expect(codexCall?.[1].headers.Authorization).toBe(`Bearer ${SECRET}`);
    expect(JSON.stringify(report)).not.toContain(SECRET);
  });

  it("reads usage once for two Claude engines on the same sign-in, since a second read at once is answered 429", async () => {
    let reads = 0;
    const fetchImpl = vi.fn<PlanFetch>(async () => ++reads > 1 ? jsonResponse({ error: "rate_limited" }, 429) : jsonResponse({
      seven_day: { utilization: 57, resets_at: "2026-10-03T00:00:00.000Z" },
    }));
    const report = await fetchPlanUsage([account("claude"), account("claude", { id: "claudeApi", name: "Claude API" })], {
      fetch: fetchImpl,
      now: () => NOW,
      credentials: { read: () => ({ token: SECRET, accountId: null, expired: false }) },
    });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(report.providers.map((provider) => [provider.id, provider.name, provider.ok, provider.weekly.usedPercent])).toEqual([
      ["claude", "Claude", true, 57],
      ["claudeApi", "Claude API", true, 57],
    ]);
  });

  it("reads a Grok login map, skips expired entries, and ignores a settings failure", async () => {
    const fresh = "grok-fresh-fixture-token";
    const stale = "grok-stale-fixture-token";
    const fetchImpl = vi.fn<PlanFetch>(async (url) => {
      if (url.includes("format=credits")) {
        return jsonResponse({
          config: { creditUsagePercent: 8, currentPeriod: { type: "WEEK", end: "2026-10-03T00:00:00.000Z" } },
        });
      }
      if (url.endsWith("/v1/settings")) return jsonResponse("nope", 500);
      return jsonResponse({ config: { creditUsagePercent: 40, currentPeriod: { type: "MONTH", end: "2026-10-26T00:00:00.000Z" } } });
    });
    const report = await fetchPlanUsage([account("grok", { name: "Grok" })], {
      fetch: fetchImpl,
      now: () => NOW,
      credentials: fileCredentialReader({
        now: () => NOW,
        env: { HOME: tmpdir(), USERPROFILE: tmpdir() },
        readText: () => JSON.stringify({
          old: { key: stale, expires_at: NOW - 60_000 },
          current: { key: fresh, expires_at: NOW + 60_000 },
        }),
      }),
    });
    expect(fetchImpl.mock.calls[0]?.[1].headers.Authorization).toBe(`Bearer ${fresh}`);
    expect(fetchImpl.mock.calls[0]?.[1].headers["X-XAI-Token-Auth"]).toBe("xai-grok-cli");
    expect(report.providers[0]).toMatchObject({
      ok: true,
      error: null,
      plan: null,
      fiveHour: { available: false },
      weekly: { available: true, remainingPercent: 92, usedPercent: 8 },
    });
    expect(report.providers[0]?.extra[0]).toMatchObject({ label: "Monthly", remainingPercent: 60 });
    expect(JSON.stringify(report)).not.toContain(fresh);
    expect(JSON.stringify(report)).not.toContain(stale);
  });

  it("caches a report for 45 seconds unless refresh is set", async () => {
    const fetchImpl = vi.fn<PlanFetch>(async () => jsonResponse({
      five_hour: { utilization: 25, resets_at: "2026-09-26T12:00:00.000Z" },
      seven_day: { utilization: 40, resets_at: "2026-10-03T00:00:00.000Z" },
    }));
    const accounts = [account("claude")];
    const credentials = { read: () => ({ token: SECRET, accountId: null, expired: false }) };
    await loadPlanUsage({ accounts, now: NOW, fetch: fetchImpl, credentials });
    await loadPlanUsage({ accounts, now: NOW + 10_000, fetch: fetchImpl, credentials });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    await loadPlanUsage({ accounts, refresh: true, now: NOW + 11_000, fetch: fetchImpl, credentials });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    await loadPlanUsage({ accounts, now: NOW + 11_000 + 45_000, fetch: fetchImpl, credentials });
    expect(fetchImpl).toHaveBeenCalledTimes(3);
  });

  it("does not share the cache when GROK_HOME changes", async () => {
    const fetchImpl = vi.fn<PlanFetch>(async () => jsonResponse({
      five_hour: { utilization: 25, resets_at: "2026-09-26T12:00:00.000Z" },
      seven_day: { utilization: 40, resets_at: "2026-10-03T00:00:00.000Z" },
    }));
    const credentials = { read: () => ({ token: SECRET, accountId: null, expired: false }) };
    await loadPlanUsage({
      accounts: [account("claude", { id: "same", environment: { GROK_HOME: "/tmp/one" } })],
      now: NOW,
      fetch: fetchImpl,
      credentials,
    });
    await loadPlanUsage({
      accounts: [account("claude", { id: "same", environment: { GROK_HOME: "/tmp/two" } })],
      now: NOW + 1_000,
      fetch: fetchImpl,
      credentials,
    });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it("lists configured subscription plan accounts and skips unsupported API engines", () => {
    expect(planAccountsFromInstances({
      claude: { driver: "claudeAgent", displayName: "  Personal Claude  ", config: { configDir: "/tmp/claude" } },
      codex: { driver: "codex" },
      grok: { driver: "grokAgent", environment: { GROK_HOME: "/tmp/grok" } },
      antigravity: { driver: "antigravityAgent" },
      cursor: { driver: "cursorAgent", displayName: "Cursor" },
      opencodeGo: { driver: "opencodeGo" },
      mistral: { driver: "mistral", displayName: "Mistral" },
      api: { driver: "grok", displayName: "Grok API" },
    })).toEqual([
      { id: "claude", name: "Personal Claude", driver: "claude", environment: {}, configDir: "/tmp/claude" },
      { id: "codex", name: "Codex", driver: "codex", environment: {} },
      { id: "grok", name: "Grok", driver: "grok", environment: { GROK_HOME: "/tmp/grok" } },
      { id: "antigravity", name: "Antigravity", driver: "antigravity", environment: {} },
      { id: "cursor", name: "Cursor", driver: "cursor", environment: {} },
      { id: "opencodeGo", name: "OpenCode Go", driver: "opencode", environment: {} },
    ]);
  });

  it("leaves a disconnected or turned-off engine out of the usage panel, even while its sign-in stays", async () => {
    const instances = {
      antigravity: { driver: "antigravityAgent" as const, hidden: true },
      claude: { driver: "claudeAgent" as const, enabled: false },
      codex: { driver: "codex" as const },
    };
    const accounts = planAccountsFromInstances(instances);
    expect(accounts.map((entry) => entry.id)).toEqual(["codex"]);
    const fetchImpl = vi.fn<PlanFetch>(async () => jsonResponse({ rate_limit: { primary_window: { used_percent: 10 } } }));
    const report = await loadPlanUsage({
      accounts,
      now: NOW,
      fetch: fetchImpl,
      credentials: { read: () => ({ token: SECRET, accountId: null, expired: false }) },
    });
    expect(report.providers.map((row) => row.id)).toEqual(["codex"]);
    const reconnected = planAccountsFromInstances({ ...instances, antigravity: { driver: "antigravityAgent" } });
    expect(reconnected.map((entry) => entry.id)).toEqual(["antigravity", "codex"]);
  });

  it("reads no usage for a ChatGPT-plan provider, whose sign-in is not the shared Codex login", async () => {
    // Reading ~/.codex/auth.json for it reported (and held) the default Codex account's limit on a different account.
    const accounts = planAccountsFromInstances({
      codex: { driver: "codex" },
      chatgpt: { driver: "codex", displayName: "ChatGPT plan", config: { authMode: "chatgpt-plan" } },
    });
    // Still listed, so a refusal-based hold names it properly.
    expect(accounts).toEqual([
      { id: "codex", name: "Codex", driver: "codex", environment: {} },
      { id: "chatgpt", name: "ChatGPT plan", driver: "codex", environment: {}, noUsage: true },
    ]);
    const fetchImpl = vi.fn<PlanFetch>(async () => jsonResponse({ rate_limit: { primary_window: { used_percent: 100 } } }));
    const report = await fetchPlanUsage(accounts, {
      fetch: fetchImpl,
      now: () => NOW,
      credentials: { read: () => ({ token: SECRET, accountId: null, expired: false }) },
    });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(report.providers.map((row) => row.id)).toEqual(["codex"]);
  });

  it("reads no usage for Claude (API key), which shares the signed-in Claude folder", () => {
    expect(planAccountsFromInstances({
      claude: { driver: "claudeAgent" },
      claudeApi: { driver: "claudeAgent", displayName: "Claude (API key)", access: "api", config: { requireApiKey: true } },
    })).toEqual([
      { id: "claude", name: "Claude", driver: "claude", environment: {} },
      { id: "claudeApi", name: "Claude (API key)", driver: "claude", environment: {}, noUsage: true },
    ]);
  });

  it("parses Claude's limits array, numeric strings, and User-Agent header", async () => {
    const parsed = parseClaudeUsage({
      limits: [
        { kind: "session", group: "session", percent: "18.5", resets_at: "2026-10-26T12:00:00Z" },
        { kind: "weekly_all", group: "weekly", percent: 42, resets_at: "2026-11-01T00:00:00Z" },
        { kind: "weekly_sonnet", group: "weekly", percent: 11, resets_at: "2026-11-01T00:00:00Z", scope: { model: { display_name: "Sonnet" } } },
      ],
    }, "Max 20x");
    expect(parsed.plan).toBe("Max 20x");
    expect(parsed.fiveHour).toMatchObject({ available: true, usedPercent: 18.5, remainingPercent: 81.5 });
    expect(parsed.weekly).toMatchObject({ available: true, usedPercent: 42, remainingPercent: 58 });
    expect(parsed.models).toEqual([
      { name: "Sonnet", windows: [expect.objectContaining({ label: "Weekly", usedPercent: 11, remainingPercent: 89 })] },
    ]);

    const fetchImpl = vi.fn<PlanFetch>(async () => jsonResponse({
      five_hour: { utilization: 12, resets_at: "2026-10-26T12:00:00Z" },
    }));
    const report = await fetchPlanUsage([account("claude")], {
      fetch: fetchImpl,
      now: () => NOW,
      credentials: fileCredentialReader({
        now: () => NOW,
        env: { HOME: tmpdir(), USERPROFILE: tmpdir() },
        readText: () => JSON.stringify({
          claudeAiOauth: { accessToken: SECRET, subscriptionType: "claude_max", rateLimitTier: "default_claude_max_20x" },
        }),
      }),
    });
    expect(fetchImpl.mock.calls[0]?.[1].headers["User-Agent"]).toMatch(/^claude-cli\//);
    expect(report.providers[0]?.plan).toBe("Max 20x");
  });

  it("renews an expired Claude credential in a dusk bot profile folder under lock, writes ASCII JSON back, and retries usage", async () => {
    const dataDir = makeTempDir("dusk-claude-renew-");
    const dir = join(dataDir, "providers", "claude-work");
    mkdirSync(dir, { recursive: true });
    const credsPath = join(dir, ".credentials.json");
    const oldToken = "claude-expired-token";
    const freshToken = "claude-renewed-token";
    const oldRefresh = "claude-old-refresh";
    const freshRefresh = "claude-new-refresh";
    writeFileSync(credsPath, JSON.stringify({
      claudeAiOauth: {
        accessToken: oldToken,
        refreshToken: oldRefresh,
        expiresAt: NOW - 60_000,
        subscriptionType: "claude_pro",
        note: "café",
      },
      unrelated: { keep: true },
    }));

    const fetchImpl = vi.fn<PlanFetch>(async (url, init) => {
      if (url.includes("/v1/oauth/token")) {
        expect(init.method).toBe("POST");
        expect(JSON.parse(init.body ?? "{}")).toMatchObject({ grant_type: "refresh_token", refresh_token: oldRefresh });
        return jsonResponse({ access_token: freshToken, refresh_token: freshRefresh, expires_in: 28_800 });
      }
      expect(init.headers.Authorization).toBe(`Bearer ${freshToken}`);
      return jsonResponse({
        five_hour: { utilization: 33, resets_at: new Date(NOW + 3_600_000).toISOString() },
        seven_day: { utilization: 55, resets_at: new Date(NOW + 86_400_000).toISOString() },
      });
    });

    const report = await fetchPlanUsage([account("claude", { configDir: dir })], {
      fetch: fetchImpl,
      now: () => NOW,
      credentials: fileCredentialReader({
        now: () => NOW,
        renewWithin: dataDir,
        env: { HOME: dir, USERPROFILE: dir },
        readText: (path) => {
          try { return readFileSync(path, "utf8"); } catch { return null; }
        },
      }),
    });

    expect(report.providers[0]).toMatchObject({ ok: true, plan: "Pro", fiveHour: { usedPercent: 33 }, weekly: { usedPercent: 55 } });
    const rawSaved = readFileSync(credsPath, "utf8");
    expect(rawSaved).toContain("\\u00e9");
    expect(JSON.parse(rawSaved)).toMatchObject({
      unrelated: { keep: true },
      claudeAiOauth: { accessToken: freshToken, refreshToken: freshRefresh, subscriptionType: "claude_pro", note: "café" },
    });
    expect(JSON.stringify(report)).not.toContain(freshToken);
    expect(JSON.stringify(report)).not.toContain(freshRefresh);
    expect(asciiJson({ café: "é" })).toBe('{"caf\\u00e9":"\\u00e9"}');
  });

  it("honors 429 Retry-After cooldown, serves last-good windows while cooling, and coalesces concurrent loadPlanUsage reads", async () => {
    let calls = 0;
    let release!: () => void;
    const gate = new Promise<void>((resolve) => { release = resolve; });
    const fetchImpl = vi.fn<PlanFetch>(async () => {
      calls += 1;
      if (calls === 1) {
        await gate;
        return jsonResponse({
          five_hour: { utilization: 25, resets_at: new Date(NOW + 3_600_000).toISOString() },
          seven_day: { utilization: 50, resets_at: new Date(NOW + 86_400_000).toISOString() },
        });
      }
      return jsonResponse({ error: "rate_limited" }, 429, { "Retry-After": "120" });
    });

    const credentials = { read: () => ({ token: SECRET, accountId: null, expired: false }) };
    const accounts = [account("claude")];

    const first = loadPlanUsage({ accounts, now: NOW, fetch: fetchImpl, credentials });
    const joined = loadPlanUsage({ accounts, now: NOW, fetch: fetchImpl, credentials });
    release();
    const [r1, r2] = await Promise.all([first, joined]);
    expect(calls).toBe(1);
    expect(r1.providers[0]?.weekly.usedPercent).toBe(50);
    expect(r2.providers[0]?.weekly.usedPercent).toBe(50);

    // Refresh hits 429 -> serves last-good windows and arms 120s cooldown.
    const r3 = await loadPlanUsage({ accounts, refresh: true, now: NOW + 60_000, fetch: fetchImpl, credentials });
    expect(calls).toBe(2);
    expect(r3.providers[0]).toMatchObject({ ok: true, weekly: { usedPercent: 50 }, fiveHour: { usedPercent: 25 } });

    // During cooldown -> skips upstream fetch completely and still returns valid last-good row.
    const r4 = await loadPlanUsage({ accounts, refresh: true, now: NOW + 120_000, fetch: fetchImpl, credentials });
    expect(calls).toBe(2);
    expect(r4.providers[0]).toMatchObject({ ok: true, weekly: { usedPercent: 50 } });

    // Past cooldown -> probes upstream again; expired 5-hour window is pruned from last-good.
    const r5 = await loadPlanUsage({ accounts, refresh: true, now: NOW + 4_000_000, fetch: fetchImpl, credentials });
    expect(calls).toBe(3);
    expect(r5.providers[0]).toMatchObject({ ok: true, fiveHour: { available: false }, weekly: { available: true, usedPercent: 50 } });
  });

  it("reads Codex keyring fallback, JWT account id, reset_after_seconds, and renews expired auth.json", async () => {
    const dir = makeTempDir("dusk-codex-");
    const jwt = makeJwt({
      exp: Math.floor((NOW + 3600_000) / 1000),
      "https://api.openai.com/auth": { chatgpt_account_id: "acct-from-jwt" },
    });
    expect(codexUsesKeyring('cli_auth_credentials_store = "keyring" # comment\n')).toBe(true);
    expect(codexUsesKeyring('cli_auth_credentials_store = "file"\n')).toBe(false);
    const expectedItem = codexKeychainItem(dir);
    expect(expectedItem.service).toBe("Codex Auth");
    expect(expectedItem.account).toMatch(/^cli\|[0-9a-f]{16}$/);

    const fetchImpl = vi.fn<PlanFetch>(async () => jsonResponse({
      plan_type: "free",
      rate_limit: {
        primary_window: { used_percent: "22", limit_window_seconds: "2592000", reset_after_seconds: "3600" },
      },
    }));
    const report = await fetchPlanUsage([account("codex", { environment: { CODEX_HOME: dir } })], {
      fetch: fetchImpl,
      now: () => NOW,
      credentials: fileCredentialReader({
        now: () => NOW,
        env: { HOME: dir, USERPROFILE: dir },
        readText: (path) => (path.endsWith("config.toml") ? 'cli_auth_credentials_store = "auto"\n' : null),
        readCodexKeychain: (service, acct) =>
          service === expectedItem.service && acct === expectedItem.account
            ? JSON.stringify({ tokens: { access_token: jwt } })
            : null,
      }),
    });
    expect(fetchImpl.mock.calls[0]?.[1].headers["ChatGPT-Account-Id"]).toBe("acct-from-jwt");
    expect(report.providers[0]).toMatchObject({
      ok: true,
      plan: "free",
      extra: [expect.objectContaining({ label: "30-day", usedPercent: 22, resetsAt: new Date(NOW + 3600_000).toISOString() })],
    });
  });

  it("treats Grok protobuf zero-omitted creditUsagePercent as 0% used when currentPeriod is present", () => {
    const parsed = parseGrokUsage({
      config: {
        currentPeriod: { type: "USAGE_PERIOD_TYPE_WEEKLY", start: "2026-10-01T00:00:00Z", end: "2026-10-08T00:00:00Z" },
      },
    });
    expect(parsed.weekly).toMatchObject({ available: true, usedPercent: 0, remainingPercent: 100, resetsAt: "2026-10-08T00:00:00.000Z" });
  });

  it("reads Antigravity limits only through agy usage --json, never Google's internal endpoints, and holds a reading for 30 minutes unless refreshed", async () => {
    const fetchImpl = vi.fn<PlanFetch>(async () => jsonResponse({}, 404));
    let next: AntigravityUsageRead = { kind: "ok", body: AGY_USAGE_PRO };
    const antigravityUsage = vi.fn<AntigravityUsageReader>(async () => next);
    const credentials = { read: vi.fn(() => ({ token: SECRET, accountId: null, expired: false })) };
    const accounts = [account("antigravity")];

    const first = await loadPlanUsage({ accounts, now: NOW, fetch: fetchImpl, credentials, antigravityUsage });
    expect(fetchImpl).not.toHaveBeenCalled();
    expect(credentials.read).not.toHaveBeenCalled();
    expect(antigravityUsage).toHaveBeenCalledWith(expect.objectContaining({ id: "antigravity", driver: "antigravity" }));
    expect(first.providers).toEqual([expect.objectContaining({
      id: "antigravity",
      ok: true,
      plan: null,
      fiveHour: expect.objectContaining({ available: true, usedPercent: 20, resetsAt: "2026-12-03T12:14:16.000Z" }),
      weekly: expect.objectContaining({ available: true, usedPercent: 30, resetsAt: "2026-12-10T07:14:16.000Z" }),
    })]);

    next = { kind: "ok", body: AGY_USAGE_FREE };
    await loadPlanUsage({ accounts, now: NOW + 60_000, fetch: fetchImpl, credentials, antigravityUsage });
    expect(antigravityUsage).toHaveBeenCalledTimes(1);
    const refreshed = await loadPlanUsage({ accounts, refresh: true, now: NOW + 61_000, fetch: fetchImpl, credentials, antigravityUsage });
    expect(antigravityUsage).toHaveBeenCalledTimes(2);
    expect(refreshed.providers[0]?.weekly).toMatchObject({ usedPercent: 0 });
    await loadPlanUsage({ accounts, now: NOW + 61_000 + 10 * 60_000, fetch: fetchImpl, credentials, antigravityUsage });
    expect(antigravityUsage).toHaveBeenCalledTimes(2);
    await loadPlanUsage({ accounts, now: NOW + 61_000 + 30 * 60_000, fetch: fetchImpl, credentials, antigravityUsage });
    expect(antigravityUsage).toHaveBeenCalledTimes(3);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("shows no Antigravity row when its CLI cannot read usage, a sign-in prompt when signed out, and the last reading while it fails", async () => {
    const fetchImpl = vi.fn<PlanFetch>(async () => jsonResponse({}, 404));
    const credentials = { read: () => ({ token: SECRET, accountId: null, expired: false }) };
    const accounts = [account("antigravity")];
    const read = (kind: AntigravityUsageRead) => vi.fn<AntigravityUsageReader>(async () => kind);

    const unsupported = await fetchPlanUsage(accounts, { fetch: fetchImpl, credentials, now: () => AGY_NOW, antigravityUsage: read({ kind: "unsupported" }) });
    expect(unsupported.providers).toEqual([]);

    const signedOut = await fetchPlanUsage(accounts, { fetch: fetchImpl, credentials, now: () => AGY_NOW, refresh: true, antigravityUsage: read({ kind: "signed-out" }) });
    expect(signedOut.providers).toEqual([expect.objectContaining({ ok: false, error: "Sign in again in Antigravity" })]);

    await fetchPlanUsage(accounts, { fetch: fetchImpl, credentials, now: () => AGY_NOW, refresh: true, antigravityUsage: read({ kind: "ok", body: AGY_USAGE_PRO }) });
    const failing = await fetchPlanUsage(accounts, { fetch: fetchImpl, credentials, now: () => AGY_NOW, refresh: true, antigravityUsage: read({ kind: "failed" }) });
    expect(failing.providers[0]).toMatchObject({ ok: true, weekly: { usedPercent: 30 } });
    const limited = await fetchPlanUsage(accounts, { fetch: fetchImpl, credentials, now: () => AGY_NOW, refresh: true, antigravityUsage: read({ kind: "rate-limited" }) });
    expect(limited.providers[0]).toMatchObject({ ok: true, weekly: { usedPercent: 30 } });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("parses agy usage --json: the Gemini group is the main row, other groups are model rows, and missing fractions come from the text", () => {
    expect(parseAntigravityCliUsage(AGY_USAGE_FREE)).toEqual({
      plan: null,
      fiveHour: { available: true, usedPercent: 0, remainingPercent: 100, resetsAt: "2026-12-03T12:14:16.000Z" },
      weekly: { available: true, usedPercent: 0, remainingPercent: 100, resetsAt: "2026-12-10T07:14:16.000Z" },
      extra: [],
      models: [],
    });
    expect(parseAntigravityCliUsage(AGY_USAGE_PRO)?.models).toEqual([
      { name: "Claude and GPT Models", windows: [
        expect.objectContaining({ label: "5-hour", usedPercent: 100, resetsAt: "2026-12-03T13:00:00.000Z" }),
        expect.objectContaining({ label: "Weekly", usedPercent: 60, resetsAt: null }),
      ] },
      { name: "Gemini 4 Argon", windows: [expect.objectContaining({ label: "Weekly", usedPercent: 50 })] },
    ]);
    expect(parseAntigravityCliUsage({ status: "SUCCESS", command: { name: "usage", data: { groups: [] } } })).toBeNull();
    expect(parseAntigravityCliUsage({ error: "Please sign in" })).toBeNull();
    expect(parseAntigravityCliUsage(null)).toBeNull();
  });

  it("fetches Cursor Connect-RPC monthly and weekly plans, plus Team dashboard fallback and isolated CURSOR_CONFIG_DIR", async () => {
    const token = makeJwt({ sub: "auth0|user_123", exp: Math.floor((NOW + 10 * 86_400_000) / 1000) });
    const monthly = parseCursorUsage(
      {
        billingCycleEnd: "2026-11-26T00:00:00Z",
        planUsage: { totalPercentUsed: 42, autoPercentUsed: 30, apiPercentUsed: 12 },
        spendLimitUsage: { individualLimit: 2000, individualUsed: 500 },
      },
      { planInfo: { planName: "Pro" } },
    );
    expect(monthly.plan).toBe("Pro");
    expect(monthly.weekly.available).toBe(false);
    expect(monthly.extra).toEqual([
      expect.objectContaining({ label: "Monthly", usedPercent: 42, remainingPercent: 58, resetsAt: "2026-11-26T00:00:00.000Z" }),
      expect.objectContaining({ label: "On-demand", usedPercent: 25, spend: { usedMinor: 500, limitMinor: 2000, currency: "USD", exponent: 2 } }),
    ]);
    expect(monthly.models.map((m) => m.name)).toEqual(["Cursor models", "Other models"]);

    const weekly = parseCursorUsage(
      { planUsage: { limit: 1000, remaining: 400 } },
      { planInfo: { planName: "Pro+", includedUsagePeriod: "INCLUDED_USAGE_PERIOD_WEEKLY", includedUsageResetsAt: new Date(NOW - 86_400_000).toISOString() } },
      { rememberedNow: NOW },
    );
    expect(weekly.weekly).toMatchObject({
      available: true,
      usedPercent: 60,
      resetsAt: new Date(NOW + 6 * 86_400_000).toISOString(),
    });

    // Team/Enterprise dashboard fallback when Connect-RPC omits planUsage
    const fetchImpl = vi.fn<PlanFetch>(async (url, init) => {
      if (url.endsWith("GetPlanInfo")) return jsonResponse({ planInfo: { planName: "Team" } });
      if (url.endsWith("GetCurrentPeriodUsage")) return jsonResponse({ billingCycleEnd: "2026-11-30T00:00:00Z" });
      if (url === "https://cursor.com/api/usage-summary") {
        expect(init.headers.Cookie).toBe(`WorkosCursorSessionToken=user_123%3A%3A${token}`);
        return jsonResponse({ billingCycleEnd: "2026-11-30T00:00:00Z", individualUsage: { plan: { totalPercentUsed: 65 } } });
      }
      if (url.startsWith("https://cursor.com/api/usage?user=user_123")) {
        return jsonResponse({ startOfMonth: "2026-11-01T00:00:00Z", "gpt-4": { numRequests: 100, maxRequestUsage: 500 } });
      }
      return jsonResponse({}, 404);
    });

    const report = await fetchPlanUsage([account("cursor")], {
      fetch: fetchImpl,
      now: () => NOW,
      credentials: fileCredentialReader({
        now: () => NOW,
        env: { HOME: tmpdir(), USERPROFILE: tmpdir(), CURSOR_AUTH_TOKEN: token },
        readText: () => null,
      }),
    });
    expect(report.providers[0]).toMatchObject({
      ok: true,
      plan: "Team",
      extra: [
        expect.objectContaining({ label: "Monthly", usedPercent: 65 }),
        expect.objectContaining({ label: "Requests", usedPercent: 20 }),
      ],
    });
    expect(JSON.stringify(report)).not.toContain(token);
    expect(parseCursorDashboardUsage(null, null).extra).toEqual([]);
  });

  it("omits OpenCode Go when no Go key is configured and reads rolling/weekly/monthly when one is present", async () => {
    const idleFetch = vi.fn<PlanFetch>();
    const empty = await fetchPlanUsage([account("opencode")], {
      fetch: idleFetch,
      now: () => NOW,
      credentials: fileCredentialReader({ now: () => NOW, env: { HOME: tmpdir(), USERPROFILE: tmpdir() }, readText: () => null }),
    });
    expect(empty.providers).toEqual([]);
    expect(idleFetch).not.toHaveBeenCalled();

    const goKey = "opencode-go-secret-key";
    const fetchImpl = vi.fn<PlanFetch>(async (url, init) => {
      expect(url).toBe("https://opencode.ai/zen/go/v1/usage");
      expect(init.headers.Authorization).toBe(`Bearer ${goKey}`);
      return jsonResponse({
        usage: {
          rolling: { percent: 0, resetsAt: new Date(NOW + 5 * 3600_000).toISOString() },
          weekly: { percent: 34, resetsAt: new Date(NOW + 3 * 86_400_000).toISOString() },
          monthly: { percent: 12, resetsAt: new Date(NOW + 20 * 86_400_000).toISOString() },
        },
      });
    });
    const active = await fetchPlanUsage([account("opencode")], {
      fetch: fetchImpl,
      now: () => NOW,
      credentials: fileCredentialReader({
        now: () => NOW,
        env: { HOME: tmpdir(), USERPROFILE: tmpdir() },
        readText: () => null,
        readOpenCodeDbKey: () => goKey,
      }),
    });
    expect(active.providers[0]).toMatchObject({
      ok: true,
      plan: "Go",
      fiveHour: { available: true, usedPercent: 0, resetsAt: null },
      weekly: { available: true, usedPercent: 34 },
      extra: [expect.objectContaining({ label: "Monthly", usedPercent: 12 })],
    });
    expect(JSON.stringify(active)).not.toContain(goKey);
    expect(parseOpenCodeUsage({ usage: {} }, NOW).plan).toBe("Go");
  });

  it("never spends the refresh token of a CLI's own Claude, Codex, Grok or Cursor login, and keeps the last reading while it is expired", async () => {
    const home = makeTempDir("dusk-cli-logins-");
    const dataDir = makeTempDir("dusk-data-");
    const expiredJwt = makeJwt({ sub: "auth0|u1", exp: Math.floor((NOW - 60_000) / 1000) });
    const files: Record<string, string> = {
      [join(home, ".claude", ".credentials.json")]: JSON.stringify({ claudeAiOauth: { accessToken: "claude-old", refreshToken: "claude-ref", expiresAt: NOW - 60_000 } }),
      [join(home, ".codex", "auth.json")]: JSON.stringify({ tokens: { access_token: expiredJwt, refresh_token: "codex-ref", account_id: "acct" } }),
      [join(home, ".grok", "auth.json")]: JSON.stringify({ "https://auth.x.ai::grok-cli": { key: "grok-old", refresh_token: "grok-ref", expires_at: new Date(NOW - 60_000).toISOString() } }),
      [join(home, ".cursor", "auth.json")]: JSON.stringify({ accessToken: expiredJwt, refreshToken: expiredJwt }),
    };
    for (const [path, text] of Object.entries(files)) {
      mkdirSync(join(path, ".."), { recursive: true });
      writeFileSync(path, text);
    }
    const fetchImpl = vi.fn<PlanFetch>(async () => jsonResponse({}, 500));
    const accounts = [account("claude"), account("codex"), account("grok"), account("cursor")];
    const report = await fetchPlanUsage(accounts, {
      fetch: fetchImpl,
      now: () => NOW,
      credentials: fileCredentialReader({
        now: () => NOW,
        renewWithin: dataDir,
        env: { HOME: home, USERPROFILE: home },
        readText: (path) => { try { return readFileSync(path, "utf8"); } catch { return null; } },
      }),
    });
    expect(fetchImpl).not.toHaveBeenCalled();
    expect(report.providers.map((row) => [row.driver, row.ok, row.error])).toEqual([
      ["claude", false, "Sign in again in Claude"],
      ["codex", false, "Sign in again in Codex"],
      ["grok", false, "Sign in again in Grok"],
      ["cursor", false, "Sign in again in Cursor"],
    ]);
    for (const [path, text] of Object.entries(files)) expect(readFileSync(path, "utf8")).toBe(text);
  });

  it("shows the last good Claude reading while the CLI's own token is expired, without renewing it", async () => {
    const dir = makeTempDir("dusk-claude-cli-");
    const credsPath = join(dir, ".credentials.json");
    const usage = vi.fn<PlanFetch>(async () => jsonResponse({
      five_hour: { utilization: 10, resets_at: new Date(NOW + 3_600_000).toISOString() },
      seven_day: { utilization: 40, resets_at: new Date(NOW + 86_400_000).toISOString() },
    }));
    let at = NOW;
    const credentials = fileCredentialReader({
      now: () => at,
      renewWithin: makeTempDir("dusk-data-"),
      env: { HOME: dir, USERPROFILE: dir },
      readText: (path) => { try { return readFileSync(path, "utf8"); } catch { return null; } },
    });
    writeFileSync(credsPath, JSON.stringify({ claudeAiOauth: { accessToken: "claude-live", refreshToken: "claude-ref", expiresAt: NOW + 60_000 } }));
    const first = await fetchPlanUsage([account("claude", { configDir: dir })], { fetch: usage, now: () => at, credentials });
    expect(first.providers[0]).toMatchObject({ ok: true, weekly: { usedPercent: 40 } });
    at = NOW + 120_000;
    const later = await fetchPlanUsage([account("claude", { configDir: dir })], { fetch: usage, now: () => at, credentials });
    expect(usage).toHaveBeenCalledTimes(1);
    expect(later.providers[0]).toMatchObject({ ok: true, weekly: { usedPercent: 40 } });
    expect(JSON.parse(readFileSync(credsPath, "utf8")).claudeAiOauth.refreshToken).toBe("claude-ref");
  });

  it("does not spend a Claude refresh token it cannot write back, and never reports an unsaved renewal", async () => {
    const dir = makeTempDir("dusk-claude-locked-");
    const credsPath = join(dir, ".credentials.json");
    const doc = JSON.stringify({ claudeAiOauth: { accessToken: "claude-old", refreshToken: "claude-ref", expiresAt: NOW - 60_000 } });
    writeFileSync(credsPath, doc);
    mkdirSync(join(dir, ".storage-write"));
    const fetchImpl = vi.fn<PlanFetch>(async () => jsonResponse({ access_token: "claude-new", refresh_token: "claude-ref-2", expires_in: 3600 }));
    const target = { kind: "claude-file" as const, folder: dir, filePath: credsPath };
    const locked = await renewClaudeToken({ target, token: "claude-old", fetch: fetchImpl, now: () => NOW, storageWaitMs: 50 });
    expect(locked).toEqual({ status: "unchanged" });
    expect(fetchImpl).not.toHaveBeenCalled();
    rmSync(join(dir, ".storage-write"), { recursive: true });

    const signedOutMeanwhile = vi.fn<PlanFetch>(async () => {
      rmSync(credsPath);
      return jsonResponse({ access_token: "claude-new", refresh_token: "claude-ref-2", expires_in: 3600 });
    });
    const unsaved = await renewClaudeToken({ target, token: "claude-old", fetch: signedOutMeanwhile, now: () => NOW });
    expect(signedOutMeanwhile).toHaveBeenCalledTimes(1);
    expect(unsaved).toEqual({ status: "unchanged" });
  });

  it("keeps Cursor to CURSOR_CONFIG_DIR without renewing it, and reads the SQLite credential stores", async () => {
    const cursorDir = makeTempDir("dusk-cursor-iso-");
    const validCursorJwt = makeJwt({ sub: "auth0|u1", exp: Math.floor((NOW + 3600_000) / 1000) });
    writeFileSync(join(cursorDir, "auth.json"), JSON.stringify({ accessToken: validCursorJwt, refreshToken: validCursorJwt }));
    const cursorFetch = vi.fn<PlanFetch>(async () => jsonResponse({}, 401));
    const cursorReport = await fetchPlanUsage([account("cursor", { environment: { CURSOR_CONFIG_DIR: cursorDir } })], {
      fetch: cursorFetch,
      now: () => NOW,
      credentials: fileCredentialReader({
        now: () => NOW,
        env: { HOME: cursorDir, USERPROFILE: cursorDir },
        readText: (path) => { try { return readFileSync(path, "utf8"); } catch { return null; } },
        readCursorKeychain: async () => ({ accessToken: "host-keychain-must-not-be-used", refreshToken: null }),
      }),
    });
    expect(cursorReport.providers[0]).toMatchObject({ ok: false, error: "Sign in again in Cursor" });
    for (const call of cursorFetch.mock.calls) {
      expect(call[0]).not.toContain("oauth/token");
      expect(call[1].headers.Authorization ?? "").not.toContain("host-keychain");
    }

    // 4. SQLite readers for Cursor state.vscdb and OpenCode 2 credential table
    const sqlDir = makeTempDir("dusk-sqlite-");
    const stateDbPath = join(sqlDir, "state.vscdb");
    const cursorDb = new DatabaseSync(stateDbPath);
    cursorDb.exec("CREATE TABLE ItemTable (key TEXT PRIMARY KEY, value TEXT)");
    cursorDb.prepare("INSERT INTO ItemTable (key, value) VALUES (?, ?)").run("cursorAuth/accessToken", "ide-tok");
    cursorDb.prepare("INSERT INTO ItemTable (key, value) VALUES (?, ?)").run("cursorAuth/stripeMembershipType", "unified_pro_plus");
    cursorDb.close();
    expect(readCursorStateDb(stateDbPath)).toEqual({
      accessToken: "ide-tok",
      refreshToken: null,
      membership: "unified_pro_plus",
    });

    const ocDbPath = join(sqlDir, "opencode.db");
    const ocDb = new DatabaseSync(ocDbPath);
    ocDb.exec("CREATE TABLE credential (integration_id TEXT, active INTEGER, time_updated INTEGER, value TEXT)");
    ocDb.prepare("INSERT INTO credential VALUES (?, ?, ?, ?)").run("opencode-go", 1, 100, JSON.stringify({ key: "oc-go-db-key" }));
    ocDb.close();
    expect(readOpenCodeGoDbKey(sqlDir)).toBe("oc-go-db-key");
  });
});
