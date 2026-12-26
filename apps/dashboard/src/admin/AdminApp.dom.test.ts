// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, test, vi } from "vitest";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const roots: Root[] = [];
afterEach(async () => { for (const root of roots.splice(0)) await act(async () => root.unmount()); document.body.innerHTML = ""; vi.unstubAllGlobals(); });
const wait = (ms: number) => act(async () => { await new Promise((resolve) => setTimeout(resolve, ms)); });

test("opening an admin page reads that page alone; another page is read only once its link is rested on", async () => {
  const read: string[] = [];
  for (const name of ["localStorage", "sessionStorage"]) vi.stubGlobal(name, { getItem: () => null, setItem() {}, removeItem() {} });
  vi.stubGlobal("requestIdleCallback", (fn: () => void) => setTimeout(fn, 0));
  vi.stubGlobal("cancelIdleCallback", (id: number) => clearTimeout(id));
  vi.stubGlobal("fetch", async (input: string) => {
    const path = String(input).replace("/v1/admin", "").split("?")[0]!;
    read.push(path);
    return path === "/me" ? Response.json({ admin: true, role: "owner", email: "owner@example.test", environment: "test", version: "0" }) : Response.json({ error: "no", code: "none" }, { status: 503 });
  });
  history.replaceState(null, "", "/admin/audit");
  const { AdminApp } = await import("./AdminApp");
  const host = document.body.appendChild(document.createElement("div")), root = createRoot(host);
  roots.push(root);
  await act(async () => root.render(createElement(AdminApp)));
  await wait(1_500);
  expect([...new Set(read)].sort()).toEqual(["/audit", "/me"]);

  const link = [...host.querySelectorAll<HTMLAnchorElement>("nav a")].find((a) => a.textContent === "revenue")!;
  const over = (type: string) => act(async () => { link.dispatchEvent(new MouseEvent(type, { bubbles: true, relatedTarget: document.body })); });
  await over("mouseover"); await over("mouseout"); await wait(300);
  expect(read).not.toContain("/revenue");
  await over("mouseover"); await wait(300);
  expect(read).toContain("/revenue");
  expect(read).not.toContain("/retention");
}, 20_000);
