import { randomUUID } from "node:crypto";
import { providerIconError } from "../../shared/provider-icon.ts";
import {
  assertSeparateClaudeAccount,
  configuredAccountDirectory,
  createClaudeAccountSchema,
  instanceSettingsSchema,
  newClaudeAccount,
} from "../claude-accounts.ts";
import { claudeCopy } from "../claude-install.ts";
import { ClaudeUpdateError, updateClaudeCli } from "../claude-update.ts";
import { persistableInstanceConfigs, saveConfig, withInstanceCli, type AppConfig } from "../config.ts";
import { addEndpoint, addEndpointSchema, isAddedEndpoint, withEndpointUrls } from "../openai-compat-endpoints.ts";
import type { InstanceConfigMap, ModelSelection, ProviderInstance } from "../contracts.ts";
import { removeAntigravityProfile } from "../drivers/antigravity-acp.ts";
import { BUILT_IN_DRIVERS } from "../drivers/builtIn.ts";
import { findCliCandidates, resetPathCache } from "../env-path.ts";
import { botBox } from "../bot-box/box.ts";
import { engineProgramNames, engineProgramRefusal, offeredPrograms } from "../host-programs.ts";
import type { ProviderRegistry } from "../harness/registry.ts";
import { checkEngine, type EngineCheck } from "../engine-check.ts";
import type { ProviderAuthSessions } from "../provider-auth-sessions.ts";
import { providerIconPatchSchema, withInstanceIcon } from "../provider-icon.ts";
import { isLoopbackHost, isProxied } from "../request-auth.ts";
import type { SessionRegistry } from "../sessions.ts";
import type { Store } from "../store.ts";
import type { BusyFlag, ConfigStatus } from "./config.ts";
import { PASS, type RouteHandler } from "./table.ts";
import { installFailureLog, installFailureReason, type InstallFailReason } from "../install-failure.ts";
import { installProgress } from "../install-progress.ts";

export interface InstanceRouteDeps {
  store: Pick<Store, "bots" | "tasks">;
  cfg: AppConfig;
  registry: Pick<ProviderRegistry, "get" | "refreshModels" | "installRuntime" | "cliTarget" | "entries" | "forgetSnapshots"> & Partial<Pick<ProviderRegistry, "freshenModelLists">>;
  sessions: Pick<SessionRegistry, "isLive">;
  providerAuthSessions: Pick<ProviderAuthSessions, "status" | "start" | "revokeOwner" | "signOut" | "complete" | "cancel" | "abandon">;
  providerConfigBusy: BusyFlag;
  providerInstancesChanging: Pick<Set<string>, "add" | "delete">;
  describeInstances(): Promise<unknown>;
  persistProviderInstance(instanceId: string, instances: InstanceConfigMap): Promise<void>;
  configStatus(): ConfigStatus;
  broadcast(payload: Record<string, unknown>): void;
  testCliBinary(cli: string, driver: (typeof BUILT_IN_DRIVERS)[number] | undefined): Promise<unknown>;
  cliProbeEnvironment(): NodeJS.ProcessEnv;
  threadBusy(botId: string, threadId: string): boolean;
  botForThread(botId: string, threadId: string): Pick<{ modelSelection: ModelSelection }, "modelSelection"> | null;
  activeGroupTurnForBot(botId: string): { threadId: string } | null;
  /** The server's tested-AI record (server/tested-ai.ts): a check there also settles the new-bot default. */
  checkInstance?(instance: ProviderInstance): Promise<EngineCheck>;
  /** This server is a dusk cloud: an address on the person's own computer or network is out of its reach. */
  cloudHome?: boolean;
  /** Moves every bot, backup, conversation and default off a provider being disconnected; without it one in use stays. */
  releaseProvider?(instanceId: string): Promise<void>;
  /** Called when an engine finishes signing in or out so cached plan limits refresh promptly. */
  onAuthChanged?(): void;
  /** Records the person's choice of a provider without reloading it: starting its sign-in here is that choice, so a
   * provider the app only found on this computer is no longer passed over for new bots and sends with no AI. */
  chooseProvider?(instanceId: string): void;
  /** An engine install failed, with its reason code (never the error text): for the experience signal. */
  installFailed?(instanceId: string, reason: InstallFailReason): void;
}

/** What a person may remove from Settings: accounts and endpoints they added. A built-in AI is found again on its own,
 * so it can only be disconnected. */
function removableInstance(instanceId: string, entry: InstanceConfigMap[string]): boolean {
  if (entry.driver === "codex" && instanceId.startsWith("chatgpt-")) return true;
  if (entry.driver === "antigravityAgent" && instanceId.startsWith("antigravity-")) return true;
  if (isAddedEndpoint(instanceId, entry)) return true;
  return entry.driver === "claudeAgent" && instanceId !== "claude";
}

interface ClaudeUpdateAnswer { status: number; body: Record<string, unknown> }

export function createInstanceRoutes(deps: InstanceRouteDeps): RouteHandler {
  const {
    store, cfg, registry, sessions, providerAuthSessions, providerConfigBusy, providerInstancesChanging,
    persistProviderInstance, configStatus, broadcast, testCliBinary, cliProbeEnvironment, threadBusy,
    botForThread, activeGroupTurnForBot,
  } = deps;
  const describeInstances = async () => withEndpointUrls(await deps.describeInstances(), cfg.instances ?? {});
  /** Bots, their backups and threads, the new-bot default, or a turn running on it: a provider in use can't go away. */
  const providerInUse = (instanceId: string): boolean => cfg.defaultModelSelection?.instanceId === instanceId || store.bots.some((bot) =>
    bot.modelSelection.instanceId === instanceId || bot.fallback?.some(candidate => candidate.instanceId === instanceId) || store.tasks(bot.id).some((task) => task.modelSelection?.instanceId === instanceId)) ||
    busyProviderSelections().some((selection) => selection.instanceId === instanceId);
  const busyProviderSelections = () => store.bots.flatMap((bot) => {
    const busyTasks = store.tasks(bot.id).filter((task) => threadBusy(bot.id, task.threadId));
    const selections = busyTasks.map((task) => botForThread(bot.id, task.threadId)!.modelSelection);
    if (activeGroupTurnForBot(bot.id) || (bot.busy && busyTasks.length === 0)) selections.push(bot.modelSelection);
    return selections;
  });
  /** After the app installed its own copy of an engine whose CLI found a copy that does not start: point the engine at the
   * app's copy, as Set CLI would. Not while provider settings are changing or a bot is using the engine. */
  const useAppCopy = async (instanceId: string, cli: string): Promise<boolean> => {
    if (providerConfigBusy.get() || busyProviderSelections().some((selection) => selection.instanceId === instanceId)) return false;
    providerConfigBusy.set(true);
    providerInstancesChanging.add(instanceId);
    try {
      const result = withInstanceCli(cfg, instanceId, cli);
      const instances = persistableInstanceConfigs(result.config);
      if (!result.ok || !Object.hasOwn(instances, instanceId)) return false;
      await persistProviderInstance(instanceId, instances);
      return true;
    } finally {
      providerInstancesChanging.delete(instanceId);
      providerConfigBusy.set(false);
    }
  };
  /** Every button that updates Claude ends here. One update runs per copy, whatever names its instances start it by, and a
   * repeat joins it. No turn starts on that copy meanwhile, and its idle sessions end first: Windows cannot replace a
   * program that runs, and elsewhere they would stay on the old one. */
  const claudeUpdates = new Map<string, { ids: string[]; done: Promise<ClaudeUpdateAnswer> }>();
  const updateClaude = (cli: string): Promise<ClaudeUpdateAnswer> => {
    const copy = claudeCopy(cli), running = claudeUpdates.get(copy);
    if (running) return running.done;
    const ids = registry.entries().map((entry) => entry.instanceId).filter((id) => {
      const target = registry.cliTarget(id);
      return target?.driverKind === "claudeAgent" && target.cli !== null && claudeCopy(target.cli) === copy;
    });
    if (busyProviderSelections().some((selection) => ids.includes(selection.instanceId))) {
      return Promise.resolve({ status: 409, body: { error: "wait for running Claude tasks to finish before updating" } });
    }
    for (const id of ids) {
      providerInstancesChanging.add(id);
      installsRunning.set(id, (installsRunning.get(id) ?? 0) + 1);
    }
    const sinks = ids.map((id) => installProgress.sink(id));
    const done = (async (): Promise<ClaudeUpdateAnswer> => {
      try {
        await Promise.allSettled(ids.map((id) => registry.get(id)?.adapter.stopAll()));
        const { version } = await updateClaudeCli(cli, cliProbeEnvironment(), undefined, { onProgress: (progress) => { for (const sink of sinks) sink(progress); } });
        resetPathCache();
        await Promise.allSettled(ids.map((id) => registry.refreshModels(id)));
        return { status: 200, body: { ok: true, version } };
      } catch (error) {
        return { status: 500, body: { error: error instanceof Error ? error.message : String(error), ...(error instanceof ClaudeUpdateError ? { command: error.command } : {}) } };
      } finally {
        claudeUpdates.delete(copy);
        for (const id of ids) {
          providerInstancesChanging.delete(id);
          installEnded(id);
        }
        // Even a failed update may have replaced the executable.
        registry.forgetSnapshots();
      }
    })();
    claudeUpdates.set(copy, { ids, done });
    return done;
  };
  const claudeUpdating = (instanceId: string) => [...claudeUpdates.values()].some(({ ids }) => ids.includes(instanceId));
  // A request the client dropped (sleep, a lost connection) keeps its install running; a repeat joins the same run.
  const installsRunning = new Map<string, number>();
  const installEnded = (instanceId: string) => {
    const left = (installsRunning.get(instanceId) ?? 1) - 1;
    if (left > 0) installsRunning.set(instanceId, left);
    else {
      installsRunning.delete(instanceId);
      installProgress.clear(instanceId);
    }
  };
  return async ({ req, res, url, path, method, auth, json, readBody }) => {
    if (method === "GET" && path === "/api/instances/hidden") {
      const hidden = Object.entries(persistableInstanceConfigs(cfg)).filter(([, entry]) => entry.hidden === true);
      return json(res, 200, { instances: hidden.map(([instanceId, entry]) => ({ instanceId, driverKind: entry.driver, displayName: entry.displayName ?? BUILT_IN_DRIVERS.find((driver) => driver.driverKind === entry.driver)?.metadata.displayName ?? instanceId,
        ...(removableInstance(instanceId, entry) ? { removable: true } : {}) })) });
    }
    if (method === "GET" && path === "/api/instances") {
      // Rescan PATH: Windows never pushes PATH changes into a live process, so a CLI installed since launch stays invisible.
      resetPathCache();
      if (url.searchParams.get("fresh") === "1") registry.forgetSnapshots();
      return json(res, 200, { instances: await describeInstances() });
    }
    // The app opened a model picker, came back to the front or back online: HTTP lists over a minute old and CLI lists over
    // two are read again in the background, and a change arrives as a config event. At most one run per 30 seconds.
    if (method === "POST" && path === "/api/instances/refresh-models") {
      if (!String(req.headers["content-type"] ?? "").toLowerCase().startsWith("application/json")) {
        return json(res, 415, { error: "content-type must be application/json" });
      }
      void registry.freshenModelLists?.({ httpMaxAgeMs: 60_000, cliMaxAgeMs: 2 * 60_000, minGapMs: 30_000 }).catch(() => {});
      return json(res, 202, { ok: true });
    }
    const companyMutation = /^\/api\/instances\/(company\.[\w.-]+)(?:\/|$)/.exec(path);
    if (companyMutation && method !== "GET") return json(res, 403, { error: "Company accounts are read-only here. Manage this connection in desktop Settings." });

    const instanceIconPatch = /^\/api\/instances\/([\w.-]+)\/icon$/.exec(path);
    if (method === "PATCH" && instanceIconPatch) {
      if (!String(req.headers["content-type"] ?? "").toLowerCase().startsWith("application/json")) {
        return json(res, 415, { error: "content-type must be application/json" });
      }
      const parsed = providerIconPatchSchema.safeParse(await readBody(req, 192 * 1024));
      if (!parsed.success) {
        const detail = parsed.error.issues[0]?.message;
        return json(res, 400, { error: detail && detail !== "Invalid input" ? detail : "Choose a built-in icon or upload a PNG, JPEG, or WebP image up to 128 KB." });
      }
      if (parsed.data.icon) {
        const invalid = providerIconError(parsed.data.icon);
        if (invalid) return json(res, 400, { error: invalid });
      }
      if (providerConfigBusy.get()) return json(res, 409, { error: "provider settings are already being updated" });
      providerConfigBusy.set(true);
      try {
        const changed = withInstanceIcon(cfg, instanceIconPatch[1], parsed.data.icon);
        if (!changed.ok) return json(res, 404, { error: `unknown instance "${instanceIconPatch[1]}"` });
        saveConfig({ instances: changed.instances }, { replaceInstances: true });
        cfg.instances = changed.instances;
        broadcast({ kind: "config", ...configStatus() });
        return json(res, 200, { instances: await describeInstances() });
      } finally { providerConfigBusy.set(false); }
    }

    if (method === "POST" && path === "/api/instances/chatgpt-accounts") {
      if (!String(req.headers["content-type"] ?? "").toLowerCase().startsWith("application/json")) return json(res, 415, { error: "content-type must be application/json" });
      const parsed = createClaudeAccountSchema.pick({ displayName: true }).safeParse(await readBody(req, 8192));
      if (!parsed.success) return json(res, 400, { error: "Enter an account name (up to 80 characters)." });
      if (providerConfigBusy.get()) return json(res, 409, { error: "provider settings are already being updated" });
      providerConfigBusy.set(true);
      try {
        const instances = persistableInstanceConfigs(cfg);
        const instanceId = `chatgpt-${randomUUID()}`;
        // Reuse the selected executable, never another account's environment.
        const cli = (instances.chatgpt?.config as { cli?: unknown } | undefined)?.cli
          ?? (instances.codex?.config as { cli?: unknown } | undefined)?.cli;
        instances[instanceId] = { driver: "codex", displayName: parsed.data.displayName,
          config: { authMode: "chatgpt-plan", ...(typeof cli === "string" && cli ? { cli } : {}) } };
        await persistProviderInstance(instanceId, instances);
        return json(res, 201, { instanceId, instances: await describeInstances() });
      } finally { providerConfigBusy.set(false); }
    }

    if (method === "POST" && path === "/api/instances/openai-compat") {
      if (!String(req.headers["content-type"] ?? "").toLowerCase().startsWith("application/json")) return json(res, 415, { error: "content-type must be application/json" });
      const parsed = addEndpointSchema.safeParse(await readBody(req, 8192));
      if (!parsed.success) return json(res, 400, { error: "Enter a display name (up to 80 characters), a base URL and an API key." });
      if (providerConfigBusy.get()) return json(res, 409, { error: "provider settings are already being updated" });
      providerConfigBusy.set(true);
      try {
        const instances = persistableInstanceConfigs(cfg);
        const added = addEndpoint(instances, parsed.data, { cloudHome: deps.cloudHome === true });
        if ("error" in added) return json(res, 400, { error: added.error });
        await persistProviderInstance(added.instanceId, instances);
        return json(res, 201, { instanceId: added.instanceId, instances: await describeInstances() });
      } finally { providerConfigBusy.set(false); }
    }

    if (method === "POST" && path === "/api/instances/claude-accounts") {
      if (!String(req.headers["content-type"] ?? "").toLowerCase().startsWith("application/json")) {
        return json(res, 415, { error: "content-type must be application/json" });
      }
      const parsed = createClaudeAccountSchema.safeParse(await readBody(req, 8192));
      if (!parsed.success) return json(res, 400, { error: "Enter an account name (up to 80 characters) and an optional configuration directory." });
      if (providerConfigBusy.get()) return json(res, 409, { error: "provider settings are already being updated" });
      providerConfigBusy.set(true);
      try {
        const { instanceId, instances } = newClaudeAccount(cfg, parsed.data);
        await persistProviderInstance(instanceId, instances);
        return json(res, 201, { instanceId, instances: await describeInstances() });
      } finally { providerConfigBusy.set(false); }
    }

    const installing = /^\/api\/instances\/([\w.-]+)\/install$/.exec(path);
    if (method === "GET" && installing) {
      res.setHeader("cache-control", "no-store");
      return json(res, 200, { progress: installProgress.get(installing[1]), installing: (installsRunning.get(installing[1]) ?? 0) > 0 });
    }

    const authStatus = /^\/api\/instances\/([\w.-]+)\/auth\/status$/.exec(path);
    if (method === "GET" && authStatus) {
      res.setHeader("cache-control", "no-store");
      const state = await providerAuthSessions.status(authStatus[1], auth.kind === "session" ? auth.session.id : "loopback", url.searchParams.get("flowId") ?? "");
      // A finished device sign-in changed what the engine reports; the page reads the engines next.
      if (state.phase !== "waiting") {
        registry.forgetSnapshots();
        if (state.phase === "succeeded") deps.onAuthChanged?.();
      }
      return json(res, 200, { auth: state });
    }
    const instanceAction = /^\/api\/instances\/([\w.-]+)\/(refresh-models|install|check|auth\/start|auth\/complete|auth\/cancel|auth\/sign-out)$/.exec(path);
    if (method === "POST" && instanceAction) {
      if (!String(req.headers["content-type"] ?? "").toLowerCase().startsWith("application/json")) {
        return json(res, 415, { error: "content-type must be application/json" });
      }
      const instanceId = instanceAction[1];
      const action = instanceAction[2];
      const owner = auth.kind === "session" ? auth.session.id : "loopback";
      if (action.startsWith("auth/")) res.setHeader("cache-control", "no-store");
      try {
        if (action === "check") {
          const instance = registry.get(instanceId);
          if (!instance) return json(res, 404, { error: "unknown instance" });
          res.setHeader("cache-control", "no-store");
          return json(res, 200, await (deps.checkInstance ?? checkEngine)(instance));
        }
        if (action === "refresh-models") {
          if (!(await registry.refreshModels(instanceId))) return json(res, 404, { error: "unknown instance" });
          return json(res, 200, { instances: await describeInstances() });
        }
        if (action === "install") {
          const claude = registry.cliTarget(instanceId);
          if (claude?.driverKind === "claudeAgent" && claude.cli && (claudeUpdating(instanceId) || (await registry.get(instanceId)?.snapshot())?.state === "available")) {
            const updated = await updateClaude(claude.cli);
            return json(res, updated.status, updated.status === 200 ? { instances: await describeInstances() } : updated.body);
          }
          let installed: Awaited<ReturnType<typeof registry.installRuntime>>;
          installsRunning.set(instanceId, (installsRunning.get(instanceId) ?? 0) + 1);
          try {
            installed = await registry.installRuntime(instanceId, installProgress.sink(instanceId));
          } catch (error) {
            const reason = installFailureReason(error);
            console.warn(installFailureLog(instanceId, reason, error));
            deps.installFailed?.(instanceId, reason);
            throw Object.assign(error instanceof Error ? error : new Error(String(error)), { installReason: reason });
          } finally {
            installEnded(instanceId);
          }
          if (!installed) return json(res, 404, { error: "This AI can't be installed automatically on this computer." });
          const usingAppCopy = installed !== true && await useAppCopy(instanceId, installed.useCli);
          return json(res, 200, { instances: await describeInstances(), ...(usingAppCopy ? { usingAppCopy: true } : {}) });
        }
        if (action === "auth/start") {
          const instance = registry.get(instanceId);
          if (!instance) return json(res, 404, { error: "unknown instance" });
          // The official local OAuth callback terminates on this machine, not a phone or a remote browser.
          if (instance.authenticationMethod === "browser-pkce" && (isProxied(req) || !isLoopbackHost(req.socket.remoteAddress))) {
            return json(res, 403, { error: "Continue with ChatGPT on the computer running dusk bot. Hosted Pro sign-in requires OpenAI's hosted-app approval." });
          }
          const startBody = await readBody(req, 4096).catch(() => null);
          deps.chooseProvider?.(instanceId);
          const started = await providerAuthSessions.start(instance, owner, { browser: startBody?.browser === true });
          if (started.phase === "succeeded") {
            registry.forgetSnapshots();
            deps.onAuthChanged?.();
          }
          // Revocation can arrive while the CLI is obtaining a device code.
          if (auth.kind === "session" && !sessions.isLive(auth.session.id)) {
            providerAuthSessions.revokeOwner(owner);
            return json(res, 401, { error: "Your session ended. Start a new sign-in." });
          }
          // the CLI's loopback is reachable from the browser only when the request did not come from another machine
          return json(res, 200, { auth: started, sameMachine: !isProxied(req) && isLoopbackHost(req.socket.remoteAddress) });
        }
        if (action === "auth/sign-out") {
          const instance = registry.get(instanceId);
          if (!instance) return json(res, 404, { error: "unknown instance" });
          await providerAuthSessions.signOut(instance, owner);
          registry.forgetSnapshots();
          deps.onAuthChanged?.();
          return json(res, 200, { instances: await describeInstances() });
        }
        if (action === "auth/complete") {
          const body = await readBody(req);
          const flowId = typeof body?.flowId === "string" ? body.flowId : "";
          // `code` for a pasted sign-in code (Claude), `callbackUrl` for a browser callback
          const callbackUrl = typeof body?.callbackUrl === "string" ? body.callbackUrl : typeof body?.code === "string" ? body.code : "";
          if (!flowId || !callbackUrl) return json(res, 400, { error: "flowId and a code or callbackUrl are required" });
          const done = await providerAuthSessions.complete(instanceId, owner, flowId, callbackUrl);
          registry.forgetSnapshots();
          deps.onAuthChanged?.();
          return json(res, 200, { ok: true, ...done });
        }
        const body = await readBody(req, 4096);
        const flowId = typeof body?.flowId === "string" ? body.flowId : "";
        const why = ["lost", "timeout", "retry"].includes(body?.why) ? body.why as "lost" | "timeout" | "retry" : "person";
        if (!flowId && body?.pending === true) await providerAuthSessions.abandon(instanceId, owner);
        else await providerAuthSessions.cancel(instanceId, owner, flowId, why);
        return json(res, 200, { ok: true });
      } catch (error) {
        const requestedStatus = error && typeof error === "object" ? (error as { status?: unknown }).status : undefined;
        const status = typeof requestedStatus === "number" && [400, 401, 404, 409, 413, 415].includes(requestedStatus) ? requestedStatus : 500;
        const installReason = error && typeof error === "object" ? (error as { installReason?: unknown }).installReason : undefined;
        return json(res, status, { error: error instanceof Error ? error.message : String(error), ...(typeof installReason === "string" ? { reason: installReason } : {}) });
      }
    }

    // ?name=claude → every `claude` on the augmented PATH, in PATH order (first = what a bare name runs).
    if (method === "GET" && path === "/api/cli-candidates") {
      const name = url.searchParams.get("name") ?? "";
      resetPathCache();
      return json(res, 200, { candidates: offeredPrograms(findCliCandidates(name), engineProgramNames(BUILT_IN_DRIVERS), botBox.enabled()) });
    }

    // POST {cli, driver} → spawn `<cli> --version` with the PATH a turn would use.
    if (method === "POST" && path === "/api/cli-test") {
      // JSON-only: this executes a local binary, so a hostile page must not send it as a simple cross-origin request.
      if (!String(req.headers["content-type"] ?? "").toLowerCase().startsWith("application/json")) {
        return json(res, 415, { error: "content-type must be application/json" });
      }
      const body = await readBody(req);
      const cli = typeof body?.cli === "string" ? body.cli.trim() : "";
      if (!cli || /[\n\r]/.test(cli)) return json(res, 400, { error: "cli must be a non-empty path" });
      const driver = typeof body?.driver === "string" ? BUILT_IN_DRIVERS.find((d) => d.driverKind === body.driver) : undefined;
      const refusal = engineProgramRefusal(cli, engineProgramNames(driver ? [driver] : BUILT_IN_DRIVERS), botBox.enabled());
      if (refusal) return json(res, 200, { ok: false, message: refusal });
      // testCliBinary uses a credential-redacted environment, so wrapper arguments cannot read inherited secrets.
      const probe = await testCliBinary(cli, driver);
      return json(res, 200, probe);
    }

    // No command or path comes from the request: the registry supplies this instance's executable. JSON-only.
    const claudeUpdate = /^\/api\/instances\/([\w.-]+)\/claude-update$/.exec(path);
    if (method === "POST" && claudeUpdate) {
      if (!String(req.headers["content-type"] ?? "").toLowerCase().startsWith("application/json")) {
        return json(res, 415, { error: "content-type must be application/json" });
      }
      await readBody(req);
      const target = registry.cliTarget(claudeUpdate[1]);
      if (!target) return json(res, 404, { error: "no such provider instance" });
      if (target.driverKind !== "claudeAgent") {
        return json(res, 400, { error: "only Claude Code instances can be updated here" });
      }
      if (!target.cli) return json(res, 409, { error: "this Claude instance has no configured executable" });
      const done = await updateClaude(target.cli);
      return json(res, done.status, done.body);
    }

    // PATCH /api/instances/:id {cli: "/path/to/cli" | ""}: "" reverts to the driver default.
    const instancePatch = /^\/api\/instances\/([\w.-]+)$/.exec(path);
    if (method === "PATCH" && instancePatch) {
      // JSON-only, so a hostile page cannot send it as a simple request.
      if (!String(req.headers["content-type"] ?? "").toLowerCase().startsWith("application/json")) {
        return json(res, 415, { error: "content-type must be application/json" });
      }
      const parsed = instanceSettingsSchema.safeParse(await readBody(req, 16384));
      if (!parsed.success) return json(res, 400, { error: "Supply a valid CLI path, account name, configuration directory, boolean tools setting or a reply wait of 1 to 60 minutes." });
      const body = parsed.data;
      const instanceId = instancePatch[1];
      if (body.cli) {
        const driver = BUILT_IN_DRIVERS.find((d) => d.driverKind === registry.cliTarget(instanceId)?.driverKind);
        const refusal = engineProgramRefusal(body.cli, engineProgramNames(driver ? [driver] : []), botBox.enabled());
        if (refusal) return json(res, 403, { error: refusal });
      }
      if (claudeUpdating(instanceId)) return json(res, 409, { error: "this provider account is being updated: try again shortly" });
      if (providerConfigBusy.get()) return json(res, 409, { error: "provider settings are already being updated" });
      if (busyProviderSelections().some((selection) => selection.instanceId === instanceId)) {
        return json(res, 409, { error: "Wait for bots using this account to finish before changing its settings." });
      }
      providerConfigBusy.set(true);
      providerInstancesChanging.add(instanceId);
      try {
        const result = body.cli === undefined ? { ok: true, config: cfg } : withInstanceCli(cfg, instanceId, body.cli);
        const instances = persistableInstanceConfigs(result.config);
        if (!result.ok || !Object.hasOwn(instances, instanceId)) return json(res, 404, { error: `unknown instance "${instanceId}"` });
        const entry = instances[instanceId];
        if ((body.configDir !== undefined && entry.driver !== "claudeAgent") || (body.displayName !== undefined && !["claudeAgent", "codex"].includes(entry.driver))) {
          return json(res, 400, { error: "Account settings are available for Claude and ChatGPT accounts only." });
        }
        if (body.hidden === true && providerInUse(instanceId)) {
          if (!deps.releaseProvider) return json(res, 409, { error: "Choose another model for the bots and default model using this provider before hiding it." });
          await deps.releaseProvider(instanceId);
        }
        // disconnecting forgets the choice; reconnecting is one
        if (body.hidden === true) {
          entry.hidden = true;
          delete entry.chosen;
        } else if (body.hidden === false) {
          delete entry.hidden;
          entry.chosen = true;
        }
        if (body.chosen === true) entry.chosen = true;
        else if (body.chosen === false) delete entry.chosen;
        if (body.tools !== undefined) {
          if (!["openai-compat", "grok", "minimax", "mistral", "cerebras", "groq", "greenference", "meta"].includes(entry.driver)) {
            return json(res, 400, { error: "The tools setting is available for OpenAI-compatible, Grok API, MiniMax API, Mistral API, Cerebras API, Groq API, Greenference API and Meta API instances only." });
          }
          entry.config = { ...entry.config as Record<string, unknown>, tools: body.tools };
        }
        if (body.replyWaitMinutes !== undefined) {
          if (entry.driver !== "openai-compat") return json(res, 400, { error: "The reply wait is available for OpenAI-compatible servers only." });
          const { replyWaitMinutes: _previous, ...rest } = (entry.config ?? {}) as Record<string, unknown>;
          entry.config = body.replyWaitMinutes === null ? rest : { ...rest, replyWaitMinutes: body.replyWaitMinutes };
        }
        if (body.displayName !== undefined) entry.displayName = body.displayName;
        if (body.configDir !== undefined) {
          let previousDir: string | undefined;
          try { previousDir = configuredAccountDirectory(entry); } catch { }
          entry.config = { ...entry.config as Record<string, unknown>, configDir: body.configDir };
          if (previousDir !== configuredAccountDirectory(entry)) {
            const used = store.bots.some((bot) => bot.modelSelection.instanceId === instanceId || bot.fallback?.some(candidate => candidate.instanceId === instanceId) || store.tasks(bot.id).some((task) =>
              task.modelSelection?.instanceId === instanceId || task.resumeCursors[instanceId] || task.lastInstanceId === instanceId));
            if (used) return json(res, 409, { error: "This account is used by bots or conversation history. Add another account and select it for the bot instead." });
            assertSeparateClaudeAccount(instances, instanceId, entry);
          }
        }
        await persistProviderInstance(instanceId, instances);
        return json(res, 200, { instances: await describeInstances() });
      } finally {
        providerInstancesChanging.delete(instanceId);
        providerConfigBusy.set(false);
      }
    }

    if (method === "DELETE" && instancePatch) {
      const instanceId = instancePatch[1];
      if (claudeUpdating(instanceId)) return json(res, 409, { error: "this provider account is being updated: try again shortly" });
      if (providerConfigBusy.get()) return json(res, 409, { error: "provider settings are already being updated" });
      const instances = persistableInstanceConfigs(cfg);
      if (!Object.hasOwn(instances, instanceId)) return json(res, 404, { error: "unknown instance" });
      const addedChatgpt = instances[instanceId].driver === "codex" && instanceId.startsWith("chatgpt-");
      const addedAntigravity = instances[instanceId].driver === "antigravityAgent" && instanceId.startsWith("antigravity-");
      if (!removableInstance(instanceId, instances[instanceId])) {
        return json(res, 400, { error: "Only added Claude, ChatGPT, and Antigravity accounts and OpenAI-compatible endpoints can be removed here." });
      }
      if (providerInUse(instanceId)) {
        return json(res, 409, { error: "Choose another account for the bots and default model using this account before removing it." });
      }
      // dusk bot keeps a ChatGPT or Antigravity account's sign-in in its own data folder: removing the account clears it.
      const live = addedChatgpt || addedAntigravity ? registry.get(instanceId) : undefined;
      if (live?.signOut) {
        try { await providerAuthSessions.signOut(live, auth.kind === "session" ? auth.session.id : "loopback"); }
        catch (error) {
          if (addedAntigravity) {
            console.warn(`antigravity: could not run ACP logout before removing ${instanceId}: ${error instanceof Error ? error.message : String(error)}`);
          } else if ((error as { code?: unknown }).code !== "chatgpt_revocation_unconfirmed") {
            return json(res, 409, { error: error instanceof Error ? error.message : String(error) });
          }
        }
      }
      providerConfigBusy.set(true);
      providerInstancesChanging.add(instanceId);
      try {
        delete instances[instanceId];
        await persistProviderInstance(instanceId, instances);
        // An added Antigravity account's Google sign-in lives in dusk bot's data folder too: removing the account deletes it.
        if (addedAntigravity) await removeAntigravityProfile(instanceId);
        return json(res, 200, { instances: await describeInstances() });
      } finally {
        providerInstancesChanging.delete(instanceId);
        providerConfigBusy.set(false);
      }
    }
    return PASS;
  };
}
