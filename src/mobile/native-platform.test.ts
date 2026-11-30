import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { nativePlatform } from "../../apps/mobile/src/native-platform";

const app = vi.hoisted(() => ({
  getInfo: vi.fn(),
  getLaunchUrl: vi.fn(),
  addListener: vi.fn(async () => ({ remove: async () => {} })),
}));
// the plugin's own folder: the root of the repo does not depend on it
vi.mock("../../apps/mobile/node_modules/@capacitor/app", () => ({ App: app }));

const never = <T>() => new Promise<T>(() => {});

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(console, "warn").mockImplementation(() => {});
  app.getInfo.mockResolvedValue({ version: "9.9.9" });
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  app.getInfo.mockReset();
  app.getLaunchUrl.mockReset();
});

it("a launch link that never answers does not hold the first render", async () => {
  app.getLaunchUrl.mockReturnValue(never());
  let platform: Awaited<ReturnType<typeof nativePlatform>> | undefined;
  void nativePlatform().then((made) => { platform = made; });
  await vi.advanceTimersByTimeAsync(0);
  expect(platform?.appVersion).toBe("9.9.9");
});

it("the launch link reaches the first listener once it answers", async () => {
  let answer: (value: { url: string }) => void = () => {};
  app.getLaunchUrl.mockReturnValue(new Promise((resolve) => { answer = resolve; }));
  const platform = await nativePlatform();
  const heard: string[] = [];
  platform.onAppUrl?.((url) => { heard.push(url); return true; });
  await vi.advanceTimersByTimeAsync(0);
  expect(heard).toEqual([]);
  answer({ url: "duskbot://open/chat" });
  await vi.advanceTimersByTimeAsync(0);
  expect(heard).toEqual(["duskbot://open/chat"]);
});

it("the version a render reads waits two seconds at most", async () => {
  app.getLaunchUrl.mockResolvedValue({ url: "" });
  app.getInfo.mockReturnValue(never());
  let platform: Awaited<ReturnType<typeof nativePlatform>> | undefined;
  void nativePlatform().then((made) => { platform = made; });
  await vi.advanceTimersByTimeAsync(1999);
  expect(platform).toBeUndefined();
  await vi.advanceTimersByTimeAsync(1);
  expect(platform).toBeDefined();
});
