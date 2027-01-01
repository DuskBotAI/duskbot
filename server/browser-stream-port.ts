// The stream port of a session's running agent-browser daemon, found without a daemon command. agent-browser 0.37.0 runs
// one command per session at a time, so `stream status` waits behind the bot's, while its stream server answers at once.
import { readFileSync } from "node:fs";

import { browserDaemonFile } from "./browser-engine.ts";

const read = (path: string): string | null => { try { return readFileSync(path, "utf8"); } catch { return null; } };

/** The port the session's `.stream` file names, once the stream there lists the tab its `.target` file names: a file a
 * dead daemon left behind can name a port another session's daemon took since, whose tabs never carry this target id. */
export async function streamingPort(env: NodeJS.ProcessEnv, timeoutMs = 1_500, connect = (url: string) => new WebSocket(url)): Promise<number | null> {
  const port = Number(read(browserDaemonFile(env, ".stream"))?.trim());
  if (!Number.isInteger(port) || port < 1 || port > 65_535) return null;
  let target: unknown;
  try { target = (JSON.parse(read(browserDaemonFile(env, ".target")) ?? "null") as { targetId?: unknown } | null)?.targetId; } catch { return null; }
  if (typeof target !== "string" || !target) return null;
  let socket: WebSocket;
  try { socket = connect(`ws://127.0.0.1:${port}/`); } catch { return null; }
  return new Promise<number | null>((resolve) => {
    const done = (found: boolean) => { clearTimeout(timer); try { socket.close(); } catch {} resolve(found ? port : null); };
    const timer = setTimeout(() => done(false), timeoutMs);
    socket.addEventListener("error", () => done(false));
    socket.addEventListener("close", () => done(false));
    socket.addEventListener("message", (event) => {
      let message: { type?: unknown; tabs?: unknown } | null = null;
      try { message = typeof event.data === "string" ? JSON.parse(event.data) : null; } catch {}
      if (message?.type === "tabs") done(Array.isArray(message.tabs) && message.tabs.some((tab) => (tab as { targetId?: unknown } | null)?.targetId === target));
    });
  });
}
