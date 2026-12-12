// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";

import type { CapRequest } from "../../../../../shared/artifacts-bridge.ts";
import { downloadName, mountArtifactFrame, outerSandbox, usercontentFromPage, type ArtifactFrameOptions, type ArtifactLoad } from "./bridge-host";

const UC = "https://usercontent.dusk.bot";
const LOAD: ArtifactLoad = { format: "html", source: "<p>hi</p>", title: "Hi", theme: "light", caps: ["downloads", "links", "user"], user: { id: "u_pseudo", name: "Ana", role: "viewer" } };

const mounted: Array<{ destroy(): void }> = [];
afterEach(() => { for (const frame of mounted.splice(0)) frame.destroy(); document.body.innerHTML = ""; vi.restoreAllMocks(); });

function mount(over: Partial<ArtifactFrameOptions> = {}, mode: "site" | "opaque" = "opaque") {
  const container = document.createElement("div");
  document.body.append(container);
  const frame = mountArtifactFrame({ container, usercontent: { origin: UC, mode }, load: LOAD, ...over });
  mounted.push(frame);
  const posted: Array<{ message: unknown; target: string; ports: MessagePort[] }> = [];
  const shimWindow = { postMessage: (message: unknown, target: string, ports: MessagePort[] = []) => posted.push({ message, target, ports }) };
  Object.defineProperty(frame.frame, "contentWindow", { configurable: true, get: () => shimWindow });
  const nonce = new URL(frame.frame.src).hash.slice(3);
  const hello = (input: { source?: unknown; origin?: string; n?: string; t?: string } = {}) => {
    window.dispatchEvent(new MessageEvent("message", { data: { t: input.t ?? "dusk.shim.hello", v: 1, n: input.n ?? nonce }, origin: input.origin ?? (mode === "site" ? UC : "null"), source: (input.source ?? shimWindow) as Window }));
  };
  const heard: unknown[] = [];
  const shimPort = () => {
    const port = posted.at(-1)!.ports[0]!;
    port.onmessage = (event) => heard.push(event.data);
    return port;
  };
  const settle = () => new Promise((resolve) => setTimeout(resolve, 20));
  return { frame, posted, nonce, hello, heard, shimPort, settle, shimWindow };
}

async function connected(over: Partial<ArtifactFrameOptions> = {}, mode: "site" | "opaque" = "opaque") {
  const env = mount(over, mode);
  env.hello();
  const port = env.shimPort();
  port.postMessage({ t: "ready" });
  await env.settle();
  const ask = async (request: Omit<CapRequest, "v">) => {
    const before = env.heard.length;
    port.postMessage({ v: 1, ...request });
    for (let tries = 0; tries < 50 && env.heard.length === before; tries++) await env.settle();
    return env.heard.at(-1) as { ok: boolean; result?: unknown; error?: { code: string; message: string } };
  };
  return { ...env, port, ask };
}

describe("the shim frame", () => {
  it("has the exact sandbox for each mode, and no referrer", () => {
    expect(outerSandbox("site")).toBe("allow-scripts allow-same-origin allow-forms");
    expect(outerSandbox("opaque")).toBe("allow-scripts allow-forms");
    const { frame } = mount();
    expect(frame.frame.getAttribute("sandbox")).toBe("allow-scripts allow-forms");
    expect(frame.frame.getAttribute("allow")).toBe("fullscreen; clipboard-write");
    expect(frame.frame.getAttribute("referrerpolicy")).toBe("no-referrer");
    expect(mount({}, "site").frame.frame.getAttribute("sandbox")).toBe("allow-scripts allow-same-origin allow-forms");
  });

  it("names its parent in the query and a fresh 128-bit nonce in the fragment, nothing else", () => {
    const a = mount();
    const b = mount();
    const url = new URL(a.frame.frame.src);
    expect(`${url.origin}${url.pathname}`).toBe(`${UC}/shim/v1`);
    expect([...url.searchParams.keys()]).toEqual(["parent"]);
    expect(url.searchParams.get("parent")).toBe(location.origin);
    expect(a.nonce).toMatch(/^[A-Za-z0-9_-]{22}$/);
    expect(a.nonce).not.toBe(b.nonce);
  });
});

describe("the handshake", () => {
  it("answers only the shim's own window, with its nonce, from the right origin for the mode", () => {
    const opaque = mount();
    opaque.hello({ source: window });
    opaque.hello({ source: {} });
    opaque.hello({ n: "AAAAAAAAAAAAAAAAAAAAAA" });
    opaque.hello({ origin: UC });
    opaque.hello({ origin: "https://evil.example" });
    opaque.hello({ t: "dusk.shim.port" });
    expect(opaque.posted).toEqual([]);
    opaque.hello();
    expect(opaque.posted).toHaveLength(1);
    expect(opaque.posted[0]!.message).toEqual({ t: "dusk.shim.port", v: 1, n: opaque.nonce });
    expect(opaque.posted[0]!.target).toBe("*");
    expect(opaque.posted[0]!.ports).toHaveLength(1);
    opaque.hello();
    expect(opaque.posted).toHaveLength(1);

    const site = mount({}, "site");
    site.hello({ origin: "null" });
    expect(site.posted).toEqual([]);
    site.hello();
    expect(site.posted[0]!.target).toBe(UC);
  });

  it("sends the artifact once the shim is ready, with nothing about the session", async () => {
    const env = await connected();
    expect(env.heard).toEqual([{ t: "load", v: 1, kind: "app", ...LOAD }]);
    const text = JSON.stringify(env.heard);
    for (const secret of ["cookie", "csrf", "token", "dusk_ar_", "email", "accountId"]) expect(text.toLowerCase()).not.toContain(secret.toLowerCase());
  });

  it("sends a theme change as an event and a new source as a load", async () => {
    const env = await connected();
    env.frame.setTheme("dark");
    env.frame.reload({ ...LOAD, source: "<p>two</p>" });
    await env.settle();
    expect(env.heard.slice(1)).toEqual([{ v: 1, ev: "theme", data: "dark" }, { t: "load", v: 1, kind: "app", ...LOAD, source: "<p>two</p>" }]);
  });

  it("stops listening when destroyed", async () => {
    const env = mount();
    env.frame.destroy();
    env.hello();
    expect(env.posted).toEqual([]);
    expect(env.frame.frame.isConnected).toBe(false);
  });
});

describe("capabilities", () => {
  it("refuses a capability the artifact was not given, and db, room and sample as unavailable", async () => {
    const env = await connected({ load: { ...LOAD, caps: ["links", "db"] } });
    expect((await env.ask({ id: "s1", cap: "downloads", op: "use" })).error?.code).toBe("forbidden");
    expect((await env.ask({ id: "s2", cap: "db", op: "use" })).error?.code).toBe("unavailable");
    expect((await env.ask({ id: "s3", cap: "links", op: "use" })).ok).toBe(true);
  });

  it("asks before opening a link, shows the full URL, and opens it without an opener", async () => {
    const confirmLink = vi.fn(async () => true);
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    const env = await connected({ confirmLink });
    const reply = await env.ask({ id: "s1", cap: "links", op: "open", args: { url: "https://example.com/a?b=1" } });
    expect(reply.ok).toBe(true);
    expect(confirmLink).toHaveBeenCalledWith("https://example.com/a?b=1");
    expect(open).toHaveBeenCalledWith("https://example.com/a?b=1", "_blank", "noopener,noreferrer");
  });

  it("does not open a link the person declined, or one that is not plain https", async () => {
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    const env = await connected({ confirmLink: async () => false });
    expect((await env.ask({ id: "s1", cap: "links", op: "open", args: { url: "https://example.com" } })).error?.code).toBe("consent_denied");
    for (const [index, url] of ["http://example.com", "javascript:alert(1)", "https://a:b@example.com"].entries()) {
      expect((await env.ask({ id: `bad${index}`, cap: "links", op: "open", args: { url } })).error?.code, url).toBe("invalid");
    }
    expect(open).not.toHaveBeenCalled();
  });

  it("rate limits links at one every two seconds", async () => {
    const confirmLink = vi.fn(async () => false);
    const env = await connected({ confirmLink });
    await env.ask({ id: "s1", cap: "links", op: "open", args: { url: "https://example.com" } });
    expect((await env.ask({ id: "s2", cap: "links", op: "open", args: { url: "https://example.com" } })).error?.code).toBe("rate_limited");
    expect(confirmLink).toHaveBeenCalledTimes(1);
  });

  it("saves a file only after the person says yes, and never one that runs", async () => {
    const confirmDownload = vi.fn(async () => true);
    const clicks: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) { clicks.push(this.download); });
    const env = await connected({ confirmDownload });
    const reply = await env.ask({ id: "s1", cap: "downloads", op: "save", args: { name: "report.csv", mime: "text/csv", data: "a,b\n1,2" } });
    expect(reply.ok).toBe(true);
    expect(confirmDownload).toHaveBeenCalledWith({ name: "report.csv", mime: "text/csv", bytes: 7 });
    expect(clicks).toEqual(["report.csv"]);
  });

  it("refuses scripts, executables, odd types and a save the person declined", async () => {
    const clicks: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) { clicks.push(this.download); });
    let at = 0;
    vi.spyOn(performance, "now").mockImplementation(() => (at += 4_000));
    const env = await connected({ confirmDownload: async () => false });
    let seq = 0;
    const save = (name: string, mime: string) => env.ask({ id: `save${++seq}`, cap: "downloads", op: "save", args: { name, mime, data: "x" } });
    expect((await save("a.txt", "text/plain")).error?.code).toBe("consent_denied");
    for (const [name, mime] of [["setup.command", "text/plain"], ["run.sh", "text/plain"], ["app.exe", "application/pdf"], ["x.js", "text/plain"], ["a.txt", "text/javascript"], ["a.bin", "application/octet-stream"], ["", "text/plain"], ["report.pdf.app", "application/pdf"]]) {
      expect((await save(name, mime)).error?.code, `${name} ${mime}`).toBe("invalid");
    }
    expect(clicks).toEqual([]);
  });

  it("answers user with the pseudonymous viewer, and shows a page's alert as a notice", async () => {
    const notice = vi.fn();
    const env = await connected({ notice });
    expect((await env.ask({ id: "s1", cap: "user", op: "get" })).result).toEqual(LOAD.user);
    await env.ask({ id: "s2", cap: "user", op: "notice", args: { kind: "alert", text: "hi" } });
    expect(notice).toHaveBeenCalledWith({ kind: "alert", text: "hi" });
    expect((await env.ask({ id: "s3", cap: "user", op: "notice", args: { kind: "open", text: "x" } })).error?.code).toBe("invalid");
  });

  it("keeps a handler's own error out of the frame", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const env = await connected({ load: { ...LOAD, caps: ["db"] }, handlers: { db: async () => { throw new Error("mongo at 10.0.0.3 refused"); } } });
    const reply = await env.ask({ id: "s1", cap: "db", op: "use" });
    expect(reply.error).toEqual({ code: "unavailable", message: "That did not work. Try again." });
    expect(error).toHaveBeenCalled();
  });
});

describe("helpers", () => {
  it("cleans file names and refuses ones that run", () => {
    expect(downloadName("report.pdf")).toBe("report.pdf");
    expect(downloadName("../../etc/passwd")).toBe("_.._etc_passwd");
    expect(downloadName("a\u0000b.txt")).toBe("a_b.txt");
    expect(downloadName(".bashrc")).toBe("bashrc");
    for (const name of ["x.exe", "x.DMG", "x.tar.sh", "x.js", "x.command", "x.app", "", "x".repeat(201), 7]) expect(downloadName(name), String(name)).toBeNull();
  });

  it("reads the user-content host from the page, or guesses it from this host", () => {
    const meta = document.createElement("meta");
    meta.name = "dusk-usercontent";
    meta.content = "site https://duskusercontent.com";
    document.head.append(meta);
    expect(usercontentFromPage(document)).toEqual({ mode: "site", origin: "https://duskusercontent.com" });
    meta.content = "site javascript:alert(1)";
    expect(usercontentFromPage(document).mode).toBe("opaque");
    meta.remove();
  });
});
