// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";

const answers: unknown[] = [];
vi.mock("@/state/api", () => ({ api: async () => answers.shift() }));
const { useModelSearch } = await import("./model-providers");

it("a search answer without a hits list (an empty or non-JSON 200) reads as no matches, not a crash", async () => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.useFakeTimers();
  let seen: unknown = "unset";
  const Probe = ({ query }: { query: string }) => { seen = useModelSearch(query); return null; };
  const root = createRoot(document.body.appendChild(document.createElement("div")));
  for (const [query, answer] of [["gpt", {}], ["claude", { hits: null }], ["gem", { error: "x" }]] as const) {
    answers.push(answer);
    act(() => root.render(createElement(Probe, { query })));
    expect(seen).toBeNull();
    await act(async () => { await vi.advanceTimersByTimeAsync(200); });
    expect(seen).toEqual([]);
  }
  act(() => root.unmount());
  vi.useRealTimers();
});
