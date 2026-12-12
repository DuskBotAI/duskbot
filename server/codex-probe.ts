// Asks one Codex build what it is and which models it lists, telling a build that is broken (it crashed, or reports
// another version) from a check that could not finish (a timeout, a signed-out account): only the first marks a release bad.
import { spawn } from "node:child_process";
import { homedir } from "node:os";

import { augmentedPath } from "./env-path.ts";
import { killCliTree, spawnCli } from "./procs.ts";

export type CodexProbe<T> = { kind: "ok"; value: T } | { kind: "broken"; why: string } | { kind: "inconclusive"; why: string };

const ENV_KEEP = /^(HOME|USERPROFILE|APPDATA|LOCALAPPDATA|SYSTEMROOT|SystemRoot|COMSPEC|PATHEXT|TMPDIR|TEMP|TMP|LANG|LC_ALL|CODEX_HOME|HTTPS?_PROXY|https?_proxy|NO_PROXY|no_proxy|SSL_CERT_FILE|NODE_EXTRA_CA_CERTS)$/;

/**
 * What a probed build gets: where it lives and finds its sign-in, and how it reaches the network; no key, token or other
 * secret this server holds. It uses the person's own CODEX_HOME rather than a copy: ChatGPT rotates the refresh token
 * when Codex renews a sign-in, so a renewal inside a copy would sign the real one out. Only a build that passed its
 * provenance, integrity and signature checks is ever probed.
 */
export function codexProbeEnv(env: NodeJS.ProcessEnv = process.env): NodeJS.ProcessEnv {
  const kept = Object.fromEntries(Object.entries(env).filter(([name, value]) => ENV_KEEP.test(name) && value !== undefined));
  return { ...kept, PATH: augmentedPath() };
}

const VERSION = /(\d+\.\d+\.\d+)/;

/** `codex --version`: broken when it exits non-zero or by a signal, or names another version. */
export function probeCodexVersion(launcher: string, expected: string | null, env: NodeJS.ProcessEnv, timeoutMs = 30_000): Promise<CodexProbe<string>> {
  return new Promise((resolve) => {
    let out = "";
    let settled = false;
    const finish = (result: CodexProbe<string>) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(result);
    };
    let child: ReturnType<typeof spawn>;
    try {
      child = spawnCli(launcher, ["--version"], { env, cwd: homedir(), stdio: ["ignore", "pipe", "ignore"] });
    } catch (error) {
      resolve({ kind: "broken", why: `did not start: ${error instanceof Error ? error.message : String(error)}` });
      return;
    }
    const timer = setTimeout(() => { void killCliTree(child); finish({ kind: "inconclusive", why: "--version timed out" }); }, timeoutMs);
    child.stdout?.setEncoding("utf8");
    child.stdout?.on("data", (chunk: string) => { if (out.length < 4096) out += chunk; });
    child.on("error", (error) => finish({ kind: "broken", why: `did not start: ${error.message}` }));
    child.on("close", (code, signal) => {
      if (code !== 0) return finish({ kind: "broken", why: `--version exited ${code}${signal ? ` (${signal})` : ""}` });
      const version = VERSION.exec(out)?.[1] ?? null;
      if (!version) return finish({ kind: "broken", why: "--version named no version" });
      if (expected && version !== expected) return finish({ kind: "broken", why: `reports ${version}, not ${expected}` });
      finish({ kind: "ok", value: version });
    });
  });
}

/**
 * The app-server handshake the Codex driver uses (`initialize`, then every page of `model/list`): the ids it lists.
 * Broken when the process exits before answering; inconclusive on a timeout, an error answer or an empty list.
 */
export function probeCodexModels(launcher: string, env: NodeJS.ProcessEnv, timeoutMs = 20_000): Promise<CodexProbe<string[]>> {
  return new Promise((resolve) => {
    let settled = false;
    let child: ReturnType<typeof spawn>;
    try {
      child = spawnCli(launcher, ["app-server"], { env, cwd: homedir(), stdio: ["pipe", "pipe", "ignore"] });
    } catch (error) {
      resolve({ kind: "broken", why: `app-server did not start: ${error instanceof Error ? error.message : String(error)}` });
      return;
    }
    const finish = (result: CodexProbe<string[]>) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      void killCliTree(child);
      resolve(result);
    };
    const timer = setTimeout(() => finish({ kind: "inconclusive", why: "app-server did not answer in time" }), timeoutMs);
    const ids: string[] = [];
    const cursors = new Set<string>();
    let next = 1;
    let buffer = "";
    const send = (method: string, params: unknown) => {
      try {
        child.stdin?.write(`${JSON.stringify({ jsonrpc: "2.0", id: next++, method, params })}\n`);
      } catch {
        finish({ kind: "broken", why: "app-server closed its input" });
      }
    };
    child.stdout?.setEncoding("utf8");
    child.stdout?.on("data", (chunk: string) => {
      buffer += chunk;
      let newline;
      while ((newline = buffer.indexOf("\n")) !== -1) {
        const line = buffer.slice(0, newline);
        buffer = buffer.slice(newline + 1);
        let message: { id?: unknown; error?: { message?: unknown }; result?: { data?: unknown; nextCursor?: unknown } };
        try { message = JSON.parse(line); } catch { continue; }
        if (typeof message.id !== "number") continue;
        if (message.error) return finish({ kind: "inconclusive", why: `answered an error: ${String(message.error.message ?? "").slice(0, 120)}` });
        if (message.id === 1) {
          try { child.stdin?.write(`${JSON.stringify({ jsonrpc: "2.0", method: "initialized", params: {} })}\n`); } catch {}
          send("model/list", { cursor: null, limit: 100 });
          continue;
        }
        const page = message.result;
        if (Array.isArray(page?.data)) {
          for (const row of page.data as Array<{ id?: unknown; hidden?: unknown }>) if (typeof row.id === "string" && row.hidden !== true) ids.push(row.id);
        }
        const cursor = typeof page?.nextCursor === "string" && page.nextCursor ? page.nextCursor : null;
        if (cursor && !cursors.has(cursor) && cursors.size < 20) {
          cursors.add(cursor);
          send("model/list", { cursor, limit: 100 });
          continue;
        }
        return finish(ids.length ? { kind: "ok", value: [...new Set(ids)] } : { kind: "inconclusive", why: "listed no model" });
      }
    });
    child.on("error", (error) => finish({ kind: "broken", why: `app-server did not start: ${error.message}` }));
    child.on("close", (code, signal) => finish({ kind: "broken", why: `app-server exited ${code}${signal ? ` (${signal})` : ""} before answering` }));
    send("initialize", { clientInfo: { name: "duskbot", version: "1" } });
  });
}

/** codex-cli's version from the app-server's `initialize` answer (`userAgent` "duskbot/0.177.3 (…)"), null when absent. */
export function versionFromUserAgent(initialized: unknown): string | null {
  const agent = (initialized as { userAgent?: unknown } | null | undefined)?.userAgent;
  return typeof agent === "string" ? /^[^/\s]+\/(\d+\.\d+\.\d+)\b/.exec(agent)?.[1] ?? null : null;
}
