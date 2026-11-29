// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { ConfigStatus } from "@/state/store";

const fixture = vi.hoisted(() => ({ selfHosted: false as boolean | null, config: {} as Partial<ConfigStatus>, dispatch: vi.fn(), api: vi.fn() }));
vi.mock("@/state/store", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/state/store")>()),
  api: fixture.api,
  useStore: () => ({ state: { config: fixture.config }, dispatch: fixture.dispatch }),
}));
vi.mock("@/lib/use-self-hosted", () => ({ useSelfHosted: () => fixture.selfHosted }));
vi.mock("./AboutMeSettings", () => ({ AboutMeSettings: () => null }));

const { ProfileFields, profilePhotoFileProblem, profilePhotoSizeProblem } = await import("./ProfileSettings");
const { InitialsAvatar } = await import("./Avatar");

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let host: HTMLDivElement;
let root: Root;
const photo = "/api/attachments/5f0c2b1e-8a43-4c1d-9e7a-2b6f1d3c4e5a.webp";

beforeEach(() => {
  fixture.selfHosted = false;
  fixture.dispatch.mockReset();
  fixture.api.mockReset();
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

describe("the profile photo", () => {
  it("takes only a PNG, JPEG, GIF or WebP of at most 10 MB", () => {
    expect(profilePhotoFileProblem({ type: "image/jpeg", size: 2_000_000 })).toBeNull();
    expect(profilePhotoFileProblem({ type: "image/webp; charset=binary", size: 10 * 1024 * 1024 })).toBeNull();
    expect(profilePhotoFileProblem({ type: "image/svg+xml", size: 900 })).toBe("settings.profile.avatar.invalidType");
    expect(profilePhotoFileProblem({ type: "image/heic", size: 900 })).toBe("settings.profile.avatar.invalidType");
    expect(profilePhotoFileProblem({ type: "image/png", size: 10 * 1024 * 1024 + 1 })).toBe("settings.profile.avatar.tooLarge");
  });

  it("refuses a picture too small to crop or too large to decode", () => {
    expect(profilePhotoSizeProblem(64, 64)).toBeNull();
    expect(profilePhotoSizeProblem(8192, 300)).toBeNull();
    expect(profilePhotoSizeProblem(63, 400)).toBe("settings.profile.avatar.tooSmall");
    expect(profilePhotoSizeProblem(400, 8193)).toBe("settings.profile.avatar.tooLargeDimensions");
  });

  it("shows the saved photo and removes it with an empty address", async () => {
    fixture.config = { profile: { name: "Ada", email: "", avatarUrl: photo } };
    fixture.api.mockResolvedValue({ profile: { name: "Ada", email: "" } });
    await act(async () => root.render(createElement(ProfileFields)));
    expect(host.querySelector(`img[src="${photo}"]`)).not.toBeNull();
    const remove = [...host.querySelectorAll("button")].find((button) => button.textContent === "Remove photo")!;
    await act(async () => remove.click());
    expect(fixture.api).toHaveBeenCalledWith("/api/config", { method: "PUT", body: JSON.stringify({ profile: { avatarUrl: "" } }) });
    expect(fixture.dispatch).toHaveBeenCalledWith({ type: "profileSaved", profile: { avatarUrl: undefined } });
  });

  it("never sends the photo with a name or email save, so a stale copy cannot overwrite a newer one", async () => {
    fixture.config = { profile: { name: "Ada", email: "", avatarUrl: photo } };
    const sent: unknown[] = [];
    vi.stubGlobal("fetch", (_path: string, init: RequestInit) => {
      sent.push(JSON.parse(String(init.body)));
      return Promise.resolve(new Response(JSON.stringify({ profile: { name: "Ada", email: "" } })));
    });
    try {
      await act(async () => root.render(createElement(ProfileFields)));
      const name = host.querySelector<HTMLInputElement>('input[aria-label="Your name"]')!;
      await act(async () => name.dispatchEvent(new FocusEvent("focusout", { bubbles: true })));
      expect(sent).toEqual([{ profile: { name: "Ada", email: "" } }]);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("saves only the signed-in person's own profile on a team, never the server's, and keeps their sign-in address", async () => {
    fixture.config = { team: { id: "team-acme-1", name: "Acme" }, profile: { name: "Bob", email: "bob@acme.test", avatarUrl: photo } };
    fixture.api.mockResolvedValue({ name: "Bob Builder", email: "bob@acme.test", aboutMe: "" });
    const fetched = vi.fn();
    vi.stubGlobal("fetch", fetched);
    try {
      await act(async () => root.render(createElement(ProfileFields)));
      const email = host.querySelector<HTMLInputElement>('input[inputmode="email"]')!;
      expect(email.readOnly).toBe(true);
      expect(email.value).toBe("bob@acme.test");
      const name = host.querySelector<HTMLInputElement>('input[aria-label="Your name"]')!;
      await act(async () => name.dispatchEvent(new FocusEvent("focusout", { bubbles: true })));
      expect(fixture.api).toHaveBeenCalledWith("/api/me", { method: "PUT", body: JSON.stringify({ name: "Bob" }), timeoutMs: 10_000 });
      expect(fixture.dispatch).toHaveBeenCalledWith({ type: "profileSaved", profile: { name: "Bob Builder", email: "bob@acme.test" } });
      const remove = [...host.querySelectorAll("button")].find((button) => button.textContent === "Remove photo")!;
      await act(async () => remove.click());
      expect(fixture.api).toHaveBeenLastCalledWith("/api/me", { method: "PUT", body: JSON.stringify({ avatarUrl: "" }), timeoutMs: 10_000 });
      expect(fetched).not.toHaveBeenCalled();
      expect(fixture.api.mock.calls.map(([path]) => path)).not.toContain("/api/config");
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("falls back to the initials in the sidebar when the stored picture is gone", async () => {
    await act(async () => root.render(createElement(InitialsAvatar, { initials: "AL", avatarUrl: photo })));
    const image = host.querySelector("img")!;
    expect(image.getAttribute("src")).toBe(photo);
    await act(async () => image.dispatchEvent(new Event("error")));
    expect(host.querySelector("img")).toBeNull();
    expect(host.textContent).toBe("AL");
  });
});

describe("name and email", () => {
  const put = vi.fn();
  const input = (label: string) => host.querySelector<HTMLInputElement>(`input[aria-label="${label}"]`)!;
  const type = (field: HTMLInputElement, value: string) => act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(field, value);
    field.dispatchEvent(new Event("input", { bubbles: true }));
  });
  const blur = (field: HTMLInputElement) => act(async () => { field.dispatchEvent(new FocusEvent("focusout", { bubbles: true })); });

  beforeEach(() => {
    put.mockReset();
    vi.stubGlobal("fetch", vi.fn(async (_url: string, init: RequestInit) => {
      put(JSON.parse(String(init.body)));
      return new Response(JSON.stringify({ profile: { name: "Ada", email: "" } }), { status: 200 });
    }));
    fixture.config = { profile: { name: "Ada", email: "" } };
  });
  afterEach(() => vi.unstubAllGlobals());

  it("keeps an address that is not an email from being saved and says so in the app's words", async () => {
    await act(async () => root.render(createElement(ProfileFields)));
    const email = input("Email");
    expect(email.type, "no browser bubble in the browser's own language").toBe("text");
    type(email, "not-an-email");
    await blur(email);
    expect(put).toHaveBeenCalledWith({ profile: { name: "Ada" } });
    expect(host.querySelector('[role="alert"]')?.textContent).toBe("Use an email address like you@example.com. It wasn't saved.");
    expect(email.getAttribute("aria-invalid")).toBe("true");
    type(email, "ada@example.com");
    expect(host.querySelector('[role="alert"]')).toBeNull();
    await blur(email);
    expect(put).toHaveBeenLastCalledWith({ profile: { name: "Ada", email: "ada@example.com" } });
  });

  it.each([true, null])("hides the email on a self-hosted or unresolved server and leaves it untouched when saving a name (%s)", async (selfHosted) => {
    fixture.selfHosted = selfHosted;
    fixture.config = { profile: { name: "Ada", email: "saved@example.test" } };
    await act(async () => root.render(createElement(ProfileFields)));
    expect(input("Email")).toBeNull();
    type(input("Your name"), "Ada Updated");
    await blur(input("Your name"));
    expect(put).toHaveBeenCalledWith({ profile: { name: "Ada Updated" } });
    expect(host.querySelector('[role="alert"]')).toBeNull();
  });

  it("caps the name at a bot name's length", async () => {
    await act(async () => root.render(createElement(ProfileFields)));
    expect(input("Your name").maxLength).toBe(80);
  });
});
