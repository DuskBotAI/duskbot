import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

import { streamingPort } from "./browser-stream-port.ts";

const dirs: string[] = [];
afterEach(() => { for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true }); });

function daemon(files: { stream?: string; target?: string }) {
  const dir = mkdtempSync(join(tmpdir(), "dusk-stream-port-"));
  dirs.push(dir);
  if (files.stream !== undefined) writeFileSync(join(dir, "s1.stream"), files.stream);
  if (files.target !== undefined) writeFileSync(join(dir, "s1.target"), files.target);
  return { AGENT_BROWSER_SOCKET_DIR: dir, AGENT_BROWSER_SESSION: "s1" };
}

/** A stream server that sends `messages` once it opens, as agent-browser's sends its status and tabs. */
function stream(messages: unknown[]) {
  const urls: string[] = [];
  const connect = vi.fn((url: string) => {
    urls.push(url);
    const socket = Object.assign(new EventTarget(), { close: vi.fn() });
    setTimeout(() => { for (const message of messages) socket.dispatchEvent(new MessageEvent("message", { data: JSON.stringify(message) })); }, 5);
    return socket as unknown as WebSocket;
  });
  return { connect, urls };
}

const tabs = (...ids: string[]) => ({ type: "tabs", tabs: ids.map((targetId) => ({ targetId, type: "page", url: "https://example.test/" })) });

describe("the stream port of a running daemon", () => {
  it("is the port the .stream file names once that stream lists the tab .target names", async () => {
    const { connect, urls } = stream([{ type: "status", connected: true }, tabs("OTHER", "T1")]);
    await expect(streamingPort(daemon({ stream: "51234\n", target: JSON.stringify({ targetId: "T1", url: "https://example.test/" }) }), 500, connect)).resolves.toBe(51234);
    expect(urls).toEqual(["ws://127.0.0.1:51234/"]);
  });

  it("is not a port another session's daemon took after this one died and left its files", async () => {
    const { connect } = stream([tabs("SOMEONE-ELSES")]);
    await expect(streamingPort(daemon({ stream: "51234", target: JSON.stringify({ targetId: "T1" }) }), 500, connect)).resolves.toBeNull();
  });

  it("asks nothing while no daemon streams the session or its tab is unknown", async () => {
    const { connect } = stream([tabs("T1")]);
    await expect(streamingPort(daemon({ target: JSON.stringify({ targetId: "T1" }) }), 500, connect)).resolves.toBeNull();
    await expect(streamingPort(daemon({ stream: "51234" }), 500, connect)).resolves.toBeNull();
    await expect(streamingPort(daemon({ stream: "51234", target: "{not json" }), 500, connect)).resolves.toBeNull();
    await expect(streamingPort(daemon({ stream: "port", target: JSON.stringify({ targetId: "T1" }) }), 500, connect)).resolves.toBeNull();
    expect(connect).not.toHaveBeenCalled();
  });

  it("gives up on a stream that never lists its tabs", async () => {
    const { connect } = stream([{ type: "status", connected: true }]);
    await expect(streamingPort(daemon({ stream: "51234", target: JSON.stringify({ targetId: "T1" }) }), 100, connect)).resolves.toBeNull();
  });
});
