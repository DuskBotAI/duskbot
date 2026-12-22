// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { ArtifactMeta, ArtifactVersionMeta, Member } from "../lib/contract";

const calls: Array<[string, ...unknown[]]> = [];
let failNext: { method: string; error: unknown } | null = null;

class FakeApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly data: Record<string, unknown>;
  constructor(status: number, data: Record<string, unknown>) { super("failed"); this.status = status; this.code = String(data.error); this.data = data; }
}

let members: Member[] = [];
let membersDelay = 0;
const respond = (method: string, ...args: unknown[]) => {
  calls.push([method, ...args]);
  if (failNext?.method === method) { const e = failNext.error; failNext = null; return Promise.reject(e); }
  if (method === "members") return membersDelay ? new Promise((resolve) => setTimeout(() => resolve({ members }), membersDelay)) : Promise.resolve({ members });
  if (method === "invite") return Promise.resolve({ status: "not_a_user", email: args[1] });
  if (method === "signupInvite") {
    const member: Member = { id: String(args[1]), email: String(args[1]), role: args[2] as Member["role"], accepted: false };
    return Promise.resolve({ status: "invited", mailed: true, member, members: [...members, member] });
  }
  return Promise.resolve({});
};

vi.mock("../lib/api", () => ({ ApiError: FakeApiError }));
vi.mock("../lib/client", () => ({
  api: new Proxy({}, { get: (_t, method: string) => (...args: unknown[]) => respond(method, ...args) }),
}));
vi.mock("../lib/toast", () => ({ toast: vi.fn() }));

const { ShareDialog, forgetKnownMembers } = await import("./ShareDialog");
const { SessionContext } = await import("../lib/session");
const { VersionSwitcher } = await import("./VersionSwitcher");

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
function mount(element: ReturnType<typeof createElement>) {
  const host = document.createElement("div");
  document.body.append(host);
  act(() => { root = createRoot(host); root.render(element); });
  return host;
}
const flush = () => act(async () => { for (let i = 0; i < 6; i++) await Promise.resolve(); });
const wait = (ms: number) => act(() => new Promise((r) => setTimeout(r, ms)));
const button = (host: ParentNode, test: (b: HTMLButtonElement) => boolean) => [...host.querySelectorAll<HTMLButtonElement>("button")].find(test)!;
const byLabel = (host: ParentNode, start: string) => button(host, (b) => (b.getAttribute("aria-label") ?? "").startsWith(start));


beforeEach(() => {
  forgetKnownMembers();
  membersDelay = 0;
  calls.length = 0;
  failNext = null;
  members = [
    { id: "m1", email: "maya@example.test", name: "Maya Rossi", role: "editor", accepted: true },
    { id: "m2", email: "priya@example.test", name: "Priya Raman", role: "viewer", accepted: true },
  ];
});
afterEach(() => { act(() => root?.unmount()); root = null; document.body.innerHTML = ""; });

const artifact: ArtifactMeta = {
  id: "aplan00000000000000000", title: "Q4 launch plan", kind: "doc", format: "pm", state: "active", head: 12,
  share: { level: "invited", linkRole: "view", pinnedVersion: null }, role: "owner", owner: { name: "Sid" }, createdBy: { kind: "person" },
  createdAt: 1, updatedAt: 2, viewCount: 0, url: "/a/aplan00000000000000000",
};

/** `linkEdit`: whether the service lets a doc's link edit (its /v1/me says so) */
const withSession = (dialog: ReturnType<typeof createElement>, linkEdit: boolean) =>
  createElement(SessionContext.Provider, { value: { state: "ready", account: { id: "u", name: "Sid", email: "sid@example.test" }, linkEdit } }, dialog);

function share(over: Partial<Parameters<typeof ShareDialog>[0]> = {}, linkEdit = true) {
  const onShareChange = vi.fn();
  const host = mount(withSession(createElement(ShareDialog, {
    open: true, onClose: vi.fn(), artifact, owner: { name: "Sid", email: "sid@example.test" }, shareGate: null, onShareChange, ...over,
  }), linkEdit));
  return { host, onShareChange };
}

async function pick(host: HTMLElement, trigger: string, item: string) {
  act(() => byLabel(host, trigger).click());
  await flush();
  const option = [...host.querySelectorAll<HTMLButtonElement>("[role^=menuitem]")].find((b) => b.textContent?.trim().startsWith(item))!;
  expect(option, `menu item ${item}`).toBeTruthy();
  act(() => option.click());
  await flush();
}

describe("the share dialog", () => {
  it("lists the owner and everyone invited, each with their role", async () => {
    const { host } = share();
    await flush();
    expect(host.textContent).toContain("Sid (you)");
    expect(byLabel(host, "Access for Maya Rossi").getAttribute("aria-label")).toBe("Access for Maya Rossi: Can edit");
    expect(byLabel(host, "Access for Priya Raman").getAttribute("aria-label")).toBe("Access for Priya Raman: Can view");
  });

  it("changes a person's role and saves it", async () => {
    const { host } = share();
    await flush();
    await pick(host, "Access for Priya Raman", "Can comment");
    expect(calls).toContainEqual(["setRole", artifact.id, "m2", "commenter"]);
    expect(byLabel(host, "Access for Priya Raman").getAttribute("aria-label")).toBe("Access for Priya Raman: Can comment");
  });

  it("puts the old role back when the change fails", async () => {
    const { host } = share();
    await flush();
    failNext = { method: "setRole", error: new Error("offline") };
    await pick(host, "Access for Maya Rossi", "Can view");
    expect(byLabel(host, "Access for Maya Rossi").getAttribute("aria-label")).toBe("Access for Maya Rossi: Can edit");
  });

  it("removes people, and the last one out makes it private again", async () => {
    members = [members[0]];
    const { host, onShareChange } = share();
    await flush();
    await pick(host, "Access for Maya Rossi", "Remove");
    expect(calls).toContainEqual(["removeMember", artifact.id, "m1"]);
    expect(host.querySelector("[data-member]")).toBeNull();
    expect(onShareChange).toHaveBeenCalledWith({ ...artifact.share, level: "private" });
  });

  it("opens it to anyone with the link", async () => {
    const { host, onShareChange } = share();
    await flush();
    await pick(host, "General access", "Anyone with the link");
    expect(onShareChange).toHaveBeenCalledWith({ ...artifact.share, level: "link" });
    expect(calls).toContainEqual(["share", artifact.id, { ...artifact.share, level: "link" }]);
  });

  it("says when an address isn't on dusk bot, adds nobody, and sends the sign-up invite on Invite them", async () => {
    const { host } = share();
    await flush();
    const input = host.querySelector<HTMLInputElement>("#share-email")!;
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, "new@qa.dusk.test");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    act(() => input.form!.requestSubmit());
    await flush();
    expect(calls).toContainEqual(["invite", artifact.id, "new@qa.dusk.test", "viewer"]);
    const state = host.querySelector("[data-share-state=not_a_user]")!;
    expect(state.textContent).toContain("This person isn't on dusk bot yet.");
    expect(host.querySelectorAll("[data-member]")).toHaveLength(2);
    act(() => button(state, (b) => b.textContent === "Invite them").click());
    await flush();
    expect(calls).toContainEqual(["signupInvite", artifact.id, "new@qa.dusk.test", "viewer"]);
    expect(host.querySelector("[data-share-state=not_a_user]")).toBeNull();
    expect(host.querySelector("[data-member='new@qa.dusk.test']")?.textContent).toContain("Invited · gets access when they join dusk bot");
  });

  it("offers no comment role for people with the link", async () => {
    const { host } = share({ artifact: { ...artifact, share: { level: "link", linkRole: "comment", pinnedVersion: null } } });
    await flush();
    expect(host.querySelector("[aria-label^='People with the link']")).toBeNull();
    expect(host.textContent).toContain("Anyone with the link can view this.");
  });

  it("lets the owner choose view or edit for a doc's link, and says plainly what edit means", async () => {
    const linked = { ...artifact, share: { level: "link" as const, linkRole: "view" as const, pinnedVersion: null } };
    const { host, onShareChange } = share({ artifact: linked });
    await flush();
    expect(byLabel(host, "What people with the link can do").getAttribute("aria-label")).toBe("What people with the link can do: Can view");
    await pick(host, "What people with the link can do", "Can edit");
    expect(calls).toContainEqual(["share", artifact.id, { level: "link", linkRole: "edit", pinnedVersion: null }]);
    expect(onShareChange).toHaveBeenCalledWith({ level: "link", linkRole: "edit", pinnedVersion: null });
    act(() => root!.render(withSession(createElement(ShareDialog, { open: true, onClose: vi.fn(), artifact: { ...linked, share: { ...linked.share, linkRole: "edit" } },
      owner: { name: "Sid", email: "sid@example.test" }, shareGate: null, onShareChange }), true)));
    expect(host.querySelector("[data-link-note]")?.textContent).toBe("Anyone with the link can change this document without signing in. You can restore any earlier version.");
  });

  it("shows no edit choice at all when the service does not let links edit", async () => {
    const { host } = share({ artifact: { ...artifact, share: { level: "link", linkRole: "view", pinnedVersion: null } } }, false);
    await flush();
    expect(host.querySelector("[aria-label^='What people with the link can do']")).toBeNull();
    expect(host.querySelector("[data-link-note]")?.getAttribute("data-link-note")).toBe("view");
  });

  it("offers no editing link for an app, and moving off the link turns editing off", async () => {
    const app = { ...artifact, kind: "app" as const, format: "html" as const, share: { level: "link" as const, linkRole: "view" as const, pinnedVersion: null } };
    const { host } = share({ artifact: app });
    await flush();
    expect(host.querySelector("[aria-label^='What people with the link can do']")).toBeNull();
    act(() => root!.unmount());
    root = null;
    const doc = share({ artifact: { ...artifact, share: { level: "link", linkRole: "edit", pinnedVersion: null } } });
    await flush();
    await pick(doc.host, "General access", "Public");
    expect(calls).toContainEqual(["share", artifact.id, { level: "public", linkRole: "view", pinnedVersion: null }]);
  });

  it("explains a new account's wait instead of opening the link, and keeps the old level", async () => {
    const { host, onShareChange } = share();
    await flush();
    failNext = { method: "share", error: new FakeApiError(403, { error: "share_gate", until: Date.now() + 5 * 3600_000 }) };
    await pick(host, "General access", "Public");
    expect(onShareChange).toHaveBeenLastCalledWith(artifact.share);
    expect(host.querySelector("[data-share-gate]")?.textContent).toContain("in about 5 hours");
  });

  it("offers to invite someone who isn't on dusk bot yet", async () => {
    const onInviteToDusk = vi.fn();
    const { host } = share({ onInviteToDusk });
    await flush();
    const input = host.querySelector<HTMLInputElement>("#share-email")!;
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, "new@example.test");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    act(() => host.querySelector("form")!.requestSubmit());
    await flush();
    expect(host.querySelector("[data-share-outsider]")?.textContent).toContain("This person isn't on dusk bot yet.");
    act(() => button(host, (b) => b.textContent === "Invite them").click());
    await flush();
    expect(onInviteToDusk).toHaveBeenCalledWith("new@example.test", "viewer");
    expect(host.querySelector("[data-share-outsider]")).toBeNull();
  });
});

const versions: ArtifactVersionMeta[] = [12, 11, 10].map((n) => ({
  n, via: n === 11 ? "bot" : "editor", author: n === 11 ? { name: "Nova", bot: "Nova" } : { name: "Sid" }, bytes: 100, createdAt: Date.now() - (12 - n) * 3600_000,
  ...(n === 11 ? { note: "Added the owners table" } : {}),
}));

describe("the version switcher", () => {
  function switcher(viewing: number) {
    const onView = vi.fn();
    const onRestore = vi.fn();
    const host = mount(createElement(VersionSwitcher, { versions, head: 12, viewing, onView, onRestore }));
    return { host, onView, onRestore };
  }

  it("names the version, who made it and when", () => {
    const { host } = switcher(11);
    const label = byLabel(host, "Version 11");
    expect(label.textContent).toContain("v11");
    expect(label.textContent).toContain("Nova");
    expect(label.getAttribute("aria-label")).toContain("Version 11 of 12, by Nova");
  });

  it("steps to the older and newer versions on its run, and stops at the ends", () => {
    const key = (host: HTMLElement, k: string) => act(() => { host.querySelector("[data-version-scrubber]")!.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true })); });
    const { host, onView } = switcher(11);
    const run = host.querySelector("[data-version-scrubber]")!;
    expect(run.getAttribute("role")).toBe("slider");
    expect(run.getAttribute("aria-valuenow")).toBe("11");
    expect([...run.querySelectorAll("[data-mark]")].map((m) => m.getAttribute("data-mark"))).toEqual(["10", "11", "12"]);
    key(host, "ArrowLeft");
    key(host, "ArrowRight");
    expect(onView.mock.calls).toEqual([[10], [12]]);
    act(() => root?.unmount());
    const atHead = switcher(12);
    key(atHead.host, "ArrowRight");
    expect(atHead.onView).not.toHaveBeenCalled();
    key(atHead.host, "Home");
    expect(atHead.onView).toHaveBeenCalledWith(10);
  });

  it("draws a bot's saves taller than a person's", () => {
    const { host } = switcher(12);
    const height = (n: number) => (host.querySelector(`[data-mark='${n}']`) as HTMLElement).style.height;
    expect(height(11)).toBe("16px");
    expect(height(12)).toBe("8px");
  });

  it("lists every version with its note, and restores any but the latest", async () => {
    const { host, onRestore, onView } = switcher(12);
    act(() => byLabel(host, "Version 12").click());
    await flush();
    const rows = [...host.querySelectorAll("[data-version]")].map((r) => r.getAttribute("data-version"));
    expect(rows).toEqual(["12", "11", "10"]);
    expect(host.textContent).toContain("Added the owners table");
    expect(host.textContent).toContain("Nova (bot) · by bot");
    expect(byLabel(host, "Restore version 12")).toBeUndefined();
    act(() => (host.querySelector("[data-version='10']") as HTMLButtonElement).click());
    expect(onView).toHaveBeenCalledWith(10);
    act(() => byLabel(host, "Restore version 11").click());
    expect(onRestore).toHaveBeenCalledWith(11);
    await wait(220);
    expect(host.querySelector("[data-version]")).toBeNull();
  });
});

describe("the share dialog opening", () => {
  const placeholders = (host: HTMLElement) => host.querySelectorAll("li[aria-hidden=true]").length;
  const people = (host: HTMLElement) => host.querySelectorAll("li[data-member]").length;

  it("shows no placeholder while a quick answer is on its way, then the people", async () => {
    membersDelay = 120;
    const { host } = share();
    await wait(60);
    expect(placeholders(host)).toBe(0);
    await wait(120);
    expect(people(host)).toBe(2);
    expect(placeholders(host)).toBe(0);
  });

  it("never shows placeholder rows, even when the answer is slow: the people come in once, with no rows to swap out", async () => {
    membersDelay = 700;
    const { host } = share();
    await wait(400);
    expect(placeholders(host)).toBe(0);
    expect(people(host)).toBe(0);
    await wait(400);
    expect(people(host)).toBe(2);
    expect(placeholders(host)).toBe(0);
  });

  it("an owner's closed dialog loads who has access, so its first open shows the list at once at its settled height", async () => {
    membersDelay = 120;
    share({ open: false, prefetch: true });
    await wait(200);
    act(() => root?.unmount()); root = null; document.body.innerHTML = "";
    membersDelay = 2_000;
    const opened = share();
    expect(people(opened.host)).toBe(2);
    expect(placeholders(opened.host)).toBe(0);
  });

  it("a private artifact is complete at once, and a second open shows the last list while it refreshes", async () => {
    const privateOne = { ...artifact, id: "aprivate00000000000000", share: { level: "private" as const, linkRole: "view" as const, pinnedVersion: null } };
    membersDelay = 2_000;
    const first = share({ artifact: privateOne });
    expect(first.host.querySelector("ul")!.getAttribute("aria-busy")).toBe("false");
    act(() => root?.unmount()); root = null; document.body.innerHTML = "";
    membersDelay = 0;
    const loaded = share();
    await flush();
    expect(people(loaded.host)).toBe(2);
    act(() => root?.unmount()); root = null; document.body.innerHTML = "";
    membersDelay = 2_000;
    const again = share();
    expect(people(again.host)).toBe(2);
    expect(placeholders(again.host)).toBe(0);
  });
});
