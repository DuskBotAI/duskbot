import { describe, expect, it } from "vitest";

import { ARTIFACT_BRIDGE_LIMITS, ARTIFACT_SANDBOX, CAP_ERRORS, CAP_NAMES, kit } from "./protocol.ts";
import { ARTIFACT_INNER_CSP, shimCsp, srcdocTemplates } from "./shim-page.ts";

const request = { v: 1, id: "r1", cap: "links", op: "open", args: { url: "https://example.com" } };
const load = { t: "load", v: 1, kind: "app", format: "html", source: "<p>hi</p>", title: "Hi", theme: "light", caps: ["links"], user: null };

describe("the sandbox flags", () => {
  it("are exactly these strings", () => {
    expect(ARTIFACT_SANDBOX).toEqual({ outerSite: "allow-scripts allow-same-origin allow-forms", outerOpaque: "allow-scripts allow-forms", inner: "allow-scripts allow-forms" });
  });

  it("never let the artifact be same-origin, navigate the top, open windows, download or show modals", () => {
    for (const flag of ["allow-same-origin", "allow-top-navigation", "allow-popups", "allow-downloads", "allow-modals", "allow-storage-access-by-user-activation", "allow-presentation"]) {
      expect(ARTIFACT_SANDBOX.inner).not.toContain(flag);
    }
    for (const flags of [ARTIFACT_SANDBOX.outerSite, ARTIFACT_SANDBOX.outerOpaque]) {
      for (const flag of ["allow-top-navigation", "allow-popups", "allow-downloads", "allow-modals", "allow-storage-access-by-user-activation", "allow-presentation"]) expect(flags).not.toContain(flag);
    }
  });
});

describe("forms", () => {
  it("are allowed on every frame on the way to the artifact, since a nested frame never holds a flag its parent lacks", () => {
    for (const flags of [ARTIFACT_SANDBOX.outerSite, ARTIFACT_SANDBOX.outerOpaque, ARTIFACT_SANDBOX.inner]) expect(flags.split(" ")).toContain("allow-forms");
  });

  it("never send anything: the shim's policy, which the srcdoc inherits, and the artifact's own both say form-action 'none'", () => {
    const formAction = (policy: string) => policy.split(";").map((part) => part.trim()).filter((part) => part.startsWith("form-action"));
    expect(formAction(shimCsp(["https://artifacts.dusk.bot"]))).toEqual(["form-action 'none'"]);
    expect(formAction(ARTIFACT_INNER_CSP)).toEqual(["form-action 'none'"]);
    const { html, jsx } = srcdocTemplates();
    for (const parts of [html, jsx]) {
      const head = parts.filter((part) => typeof part === "string").join("");
      expect(head.indexOf("form-action 'none'")).toBeGreaterThan(-1);
      expect(head.indexOf("http-equiv=\"Content-Security-Policy\"")).toBeLessThan(head.indexOf("<script"));
    }
  });
});

describe("capability requests", () => {
  it("takes a well-formed request and drops fields it does not know", () => {
    expect(kit.asCapRequest({ ...request, extra: "x" })).toEqual(request);
    expect(kit.asCapRequest({ v: 1, id: "a.b:c-1", cap: "user", op: "use" })).toEqual({ v: 1, id: "a.b:c-1", cap: "user", op: "use" });
  });

  it("refuses a missing or wrong version, an unknown capability or op, a bad id and non-object args", () => {
    const bad = [
      { ...request, v: undefined }, { ...request, v: 2 }, { ...request, v: "1" },
      { ...request, cap: "fs" }, { ...request, cap: "constructor" }, { ...request, cap: undefined },
      { ...request, op: "" }, { ...request, op: "Open" }, { ...request, op: "a".repeat(41) }, { ...request, op: "open now" }, { ...request, op: 1 },
      { ...request, id: "" }, { ...request, id: "x".repeat(65) }, { ...request, id: "a b" }, { ...request, id: 7 },
      { ...request, args: [] }, { ...request, args: "x" }, { ...request, args: null }, { ...request, args: new Date() },
      null, undefined, "string", [request], Object.create({ v: 1 }),
    ];
    for (const value of bad) expect(kit.asCapRequest(value), JSON.stringify(value)).toBeNull();
  });

  it("refuses a message over 1 MB, measured in bytes", () => {
    expect(kit.asCapRequest({ ...request, args: { text: "x".repeat(ARTIFACT_BRIDGE_LIMITS.messageBytes) } })).toBeNull();
    // 400k three-byte characters is 1.2 MB though only 400k UTF-16 units
    expect(kit.asCapRequest({ ...request, args: { text: "€".repeat(400_000) } })).toBeNull();
    expect(kit.asCapRequest({ ...request, args: { text: "x".repeat(900_000) } })).not.toBeNull();
    const cyclic: Record<string, unknown> = {};
    cyclic.self = cyclic;
    expect(kit.asCapRequest({ ...request, args: cyclic })).toBeNull();
  });

  it("lets a download's bytes past the message cap, up to 20 MB, as a string or an ArrayBuffer only", () => {
    const save = (data: unknown) => ({ v: 1, id: "d1", cap: "downloads", op: "save", args: { name: "a.txt", mime: "text/plain", data } });
    expect(kit.asCapRequest(save(new ArrayBuffer(5 * 1024 * 1024)))).not.toBeNull();
    expect(kit.asCapRequest(save("x".repeat(3 * 1024 * 1024)))).not.toBeNull();
    expect(kit.asCapRequest(save(new ArrayBuffer(ARTIFACT_BRIDGE_LIMITS.downloadBytes + 1)))).toBeNull();
    expect(kit.asCapRequest(save(new Uint8Array(3 * 1024 * 1024)))).toBeNull();
    expect(kit.asCapRequest({ v: 1, id: "d1", cap: "downloads", op: "save", args: { name: "x".repeat(2_000_000), data: "x" } })).toBeNull();
    // the exception is only for downloads.save
    expect(kit.asCapRequest({ v: 1, id: "u1", cap: "user", op: "notice", args: { data: "x".repeat(2_000_000) } })).toBeNull();
  });
});

describe("replies and events", () => {
  it("takes ok and error replies, and only known error codes", () => {
    expect(kit.asCapReply({ v: 1, id: "s1", ok: true, result: { a: 1 } })).toEqual({ v: 1, id: "s1", ok: true, result: { a: 1 } });
    expect(kit.asCapReply({ v: 1, id: "s1", ok: true })).toEqual({ v: 1, id: "s1", ok: true });
    for (const code of CAP_ERRORS) expect(kit.asCapReply({ v: 1, id: "s1", ok: false, error: { code, message: "m" } })).not.toBeNull();
    expect(kit.asCapReply({ v: 1, id: "s1", ok: false, error: { code: "boom", message: "m" } })).toBeNull();
    expect(kit.asCapReply({ v: 1, id: "s1", ok: false })).toBeNull();
    expect(kit.asCapReply({ v: 1, id: "s1", ok: "yes" })).toBeNull();
    expect(kit.asCapReply({ id: "s1", ok: true })).toBeNull();
  });

  it("takes events with a short name, and a theme only when it is light or dark", () => {
    expect(kit.asCapEvent({ v: 1, ev: "theme", data: "dark" })).toEqual({ v: 1, ev: "theme", data: "dark" });
    expect(kit.asCapEvent({ v: 1, ev: "theme", data: "<script>" })).toBeNull();
    expect(kit.asCapEvent({ v: 1, ev: "room.peers", sub: "s", data: [1] })).toEqual({ v: 1, ev: "room.peers", sub: "s", data: [1] });
    expect(kit.asCapEvent({ v: 1, ev: "Room" })).toBeNull();
    expect(kit.asCapEvent({ v: 1, ev: "x", sub: "s".repeat(201) })).toBeNull();
  });
});

describe("notes from the artifact", () => {
  it("rounds sizes, clips errors and keeps colours to plain CSS colour syntax", () => {
    expect(kit.asInnerNote({ t: "size", height: 100.2 })).toEqual({ t: "size", height: 101 });
    expect(kit.asInnerNote({ t: "size", height: -1 })).toBeNull();
    expect(kit.asInnerNote({ t: "size", height: Number.POSITIVE_INFINITY })).toBeNull();
    expect(kit.asInnerNote({ t: "size", height: ARTIFACT_BRIDGE_LIMITS.maxHeight + 1 })).toBeNull();
    expect(kit.asInnerNote({ t: "error", message: "x".repeat(5_000), line: 3 })).toEqual({ t: "error", message: "x".repeat(ARTIFACT_BRIDGE_LIMITS.errorChars), line: 3 });
    expect(kit.asInnerNote({ t: "error", message: "" })).toBeNull();
    expect(kit.asInnerNote({ t: "bg", color: "rgb(12, 12, 14)" })).toEqual({ t: "bg", color: "rgb(12, 12, 14)" });
    expect(kit.asInnerNote({ t: "bg", color: "#fff" })).toEqual({ t: "bg", color: "#fff" });
    for (const color of ["url(https://evil.example/x)", "red;background:url(x)", "var(--x)", "expression(alert(1))", "rgb(1,2,3)) url(x"]) expect(kit.asInnerNote({ t: "bg", color }), color).toBeNull();
    expect(kit.asInnerNote({ t: "ready" })).toBeNull();
    expect(kit.asShimNote({ t: "ready" })).toEqual({ t: "ready" });
    expect(kit.asInnerNote({ t: "rendered", ms: 12.6 })).toEqual({ t: "rendered", ms: 13 });
  });
});

describe("the load message", () => {
  it("takes a well-formed load and dedupes capabilities", () => {
    expect(kit.asShimLoad({ ...load, caps: ["links", "links", "user"] })).toEqual({ ...load, caps: ["links", "user"] });
    expect(kit.asShimLoad({ ...load, user: { id: "u_1", name: "Ana", role: "viewer", email: "a@b.test" } })?.user).toEqual({ id: "u_1", name: "Ana", role: "viewer" });
  });

  it("refuses an oversized source, a long title, unknown capabilities, a bad theme and a bad user", () => {
    for (const value of [
      { ...load, source: "x".repeat(ARTIFACT_BRIDGE_LIMITS.sourceBytes + 1) },
      { ...load, title: "x".repeat(121) },
      { ...load, caps: ["fs"] },
      { ...load, theme: "blue" },
      { ...load, format: "pm" },
      { ...load, kind: "doc" },
      { ...load, user: { id: "a b", name: "x", role: "viewer" } },
      { ...load, user: { id: "u", name: "x", role: "admin" } },
      { ...load, user: undefined },
    ]) expect(kit.asShimLoad(value)).toBeNull();
    expect(CAP_NAMES).toEqual(["db", "room", "sample", "downloads", "user", "links"]);
  });
});

describe("links and limits", () => {
  it("opens only https links without user info, with a short query", () => {
    expect(kit.safeLink("https://example.com/a?b=1")).toBe("https://example.com/a?b=1");
    for (const url of ["http://example.com", "javascript:alert(1)", "data:text/html,x", "https://u:p@example.com", "https://u@example.com", `https://example.com/?${"q".repeat(513)}`, `https://example.com/${"p".repeat(2_100)}`, "", 7, "file:///etc/passwd"]) {
      expect(kit.safeLink(url), String(url)).toBeNull();
    }
  });

  it("rate limits by every window at once", () => {
    let at = 0;
    const limit = kit.limiter([[1_000, 2], [10_000, 3]], () => at);
    expect([limit.take(), limit.take(), limit.take()]).toEqual([true, true, false]);
    at = 1_000;
    expect(limit.take()).toBe(true);
    expect(limit.take()).toBe(false);
    at = 10_001;
    expect(limit.take()).toBe(true);
  });
});
