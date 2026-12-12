// @vitest-environment happy-dom
import { act, createElement, useState } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { currentKind, placeHealth, placeTitle, withThisComputer } from "./WorkspacesSettings";
import { refreshPlaces, usePlaces } from "@/lib/places";
import { Segmented } from "./ui/Segmented";

it("dots a place green while it answers, gray while asleep or setting up, red when it needs the person", () => {
  expect(placeHealth({ opens: true })).toBe("online");
  expect(placeHealth({ opens: true, offline: true })).toBe("offline");
  expect(placeHealth({ opens: false })).toBe("offline");
  expect(placeHealth({ opens: true, progress: 0.4 })).toBe("setting-up");
  expect(placeHealth({ opens: true, ended: true })).toBe("problem");
  expect(placeHealth({ opens: false, waiting: true, progress: 0 })).toBe("problem");
});

it("names the window's own place by what it is when there is no list: a server connected by hand is never this computer", () => {
  expect(currentKind({ local: false })).toBe("server");
  expect(currentKind({ local: false, role: "Admin" })).toBe("team");
  expect(currentKind({ local: false, home: true })).toBe("cloud");
  expect(currentKind({ local: true })).toBe("computer");
  expect(currentKind(null)).toBe("computer");
});

it("moves a segmented pill's choice with the arrows, wrapping, and keeps one tab stop", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  function Harness() {
    const [value, setValue] = useState<"a" | "b" | "c">("a");
    return createElement(Segmented<"a" | "b" | "c">, { value, onChange: setValue, "aria-label": "pick", options: [{ value: "a", label: "a" }, { value: "b", label: "b" }, { value: "c", label: "c" }] });
  }
  await act(async () => root.render(createElement(Harness)));
  const radios = () => [...host.querySelectorAll<HTMLButtonElement>('[role="radio"]')];
  const checked = () => radios().find((radio) => radio.getAttribute("aria-checked") === "true")?.textContent;
  expect(radios().map((radio) => radio.tabIndex)).toEqual([0, -1, -1]);
  const group = host.querySelector('[role="radiogroup"]')!;
  await act(async () => { group.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true })); });
  expect(checked()).toBe("c");
  await act(async () => { group.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true })); });
  expect(checked()).toBe("a");
  await act(async () => radios()[1]!.click());
  expect(checked()).toBe("b");
  await act(async () => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});

it("always lists This computer on the desktop app, so a window showing a server or a Cloud can switch back", () => {
  const server = { id: "current", name: "780546b093412098ca", color: null, opens: true, active: true as const, kind: "server" as const };
  const listed = withThisComputer([server], true);
  expect(listed.map((place) => [place.id, place.kind, place.active === true])).toEqual([["local", "computer", false], ["current", "server", true]]);
  expect(listed[0]!.name).toBe("This computer");
  expect(withThisComputer([{ ...server, kind: "cloud" }], true)[0]!.kind, "My Cloud as home too").toBe("computer");
  const here = [{ ...server, name: "This computer", kind: "computer" as const }];
  expect(withThisComputer(here, true), "this computer's own page already has it, once").toBe(here);
  expect(withThisComputer([server], false), "a browser, or an app that is only another computer's remote client").toEqual([server]);
});

it("names a server by its kind when all it has is a machine id, and keeps every real name", () => {
  expect(placeTitle("780546b093412098ca", "Your server")).toBe("Your server");
  expect(placeTitle("nas-at-home", "Your server")).toBe("nas-at-home");
  expect(placeTitle("DESKTOP-CD9J3KM", "Your server")).toBe("DESKTOP-CD9J3KM");
  expect(placeTitle("cafe", "Your server")).toBe("cafe");
});

it("surfaces a readable error when loading places fails instead of failing silently", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  window.duskDesktop = {
    workspaces: {
      places: vi.fn().mockRejectedValue(new Error("places offline")),
    },
  } as unknown as Window["duskDesktop"];
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  let latestError: string | null | undefined;
  function Probe() {
    const places = usePlaces();
    latestError = places.error;
    return createElement("span", null, places.error ?? "");
  }
  try {
    await act(async () => { root.render(createElement(Probe)); });
    await act(async () => { await refreshPlaces(); });
    expect(latestError).toBe("places offline");
    expect(host.textContent).toBe("places offline");
  } finally {
    await act(async () => root.unmount());
    delete window.duskDesktop;
    host.remove();
    vi.unstubAllGlobals();
  }
});
