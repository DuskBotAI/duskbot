// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { SessionContext, type Session } from "../lib/session";
import { StatePage } from "./Editor";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const ID = "a" + "b".repeat(21);
let host: HTMLDivElement;
let root: Root;
beforeEach(() => { history.replaceState(null, "", `/a/${ID}`); host = document.createElement("div"); document.body.append(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); });

function render(session: Session) {
  const signedIn = session.state === "ready" && !!session.account;
  act(() => root.render(createElement(SessionContext.Provider, { value: session }, createElement(StatePage, { load: { state: "missing" }, onRetry: () => {}, signedIn }))));
}
const links = () => [...host.querySelectorAll("a")].map((a) => [a.textContent, a.getAttribute("href")]);

describe("an artifact that isn't here", () => {
  it("names the signed-in account and offers to switch, coming back to this artifact", () => {
    render({ state: "ready", account: { id: "acct-a", name: "A", email: "a@qa.dusk.test" } });
    expect(host.querySelector("h1")?.textContent).toBe("This artifact isn't here");
    expect(host.querySelector("p")?.textContent).toBe("You're signed in as a@qa.dusk.test, and this link doesn't open for that account.");
    expect(links()).toEqual([["Use another account", `/auth/sign-in?next=%2Fa%2F${ID}&switch=1`]]);
    expect(host.querySelector("button")?.textContent).toBe("Go to your artifacts");
  });

  it("asks a signed-out visitor to sign in, coming back here", () => {
    render({ state: "ready", account: null });
    expect(host.querySelector("h1")?.textContent).toBe("Sign in to open this");
    expect(links()).toEqual([["Sign in", `/auth/sign-in?next=%2Fa%2F${ID}`]]);
  });
});
