// @vitest-environment happy-dom
import { expect, it, vi } from "vitest";
import { glassBridge } from "../../apps/mobile/src/native-platform";
import { onAttachToComposer } from "@/lib/native-attach";

it("attaches a pasted image once, however many screens listen to the glass", async () => {
  const listeners: Array<(event: unknown) => void> = [];
  const plugin = { addListener: (_: string, fn: (event: unknown) => void) => { listeners.push(fn); return Promise.resolve({ remove: async () => {} }); } };
  vi.stubGlobal("fetch", vi.fn(async () => new Response("png")));
  const bridge = glassBridge(plugin as unknown as Parameters<typeof glassBridge>[0]);
  const home = vi.fn();
  const chat = vi.fn();
  bridge.onEvent(home);
  bridge.onEvent(chat);
  const attached: File[][] = [];
  const off = onAttachToComposer((files) => attached.push(files));
  for (const fn of listeners) fn({ type: "paste", files: [{ path: "/tmp/pasted-1.png", name: "pasted-1.png", type: "image/png" }] });
  await vi.waitFor(() => expect(attached.length).toBeGreaterThan(0));
  await new Promise((resolve) => setTimeout(resolve, 20));
  expect(attached.map((files) => files.map((file) => file.name))).toEqual([["pasted-1.png"]]);
  expect(home).not.toHaveBeenCalled();
  expect(chat).not.toHaveBeenCalled();
  off();
  vi.unstubAllGlobals();
});
