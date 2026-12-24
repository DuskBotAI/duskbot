import { expect, it, vi } from "vitest";
import { phoneVoiceOut, type VoicePlugin } from "../../apps/mobile/src/native-platform";

function fakePlugin() {
  let start: ((event: { id?: number }) => void) | undefined;
  const settles: Array<(value: { status?: string }) => void> = [];
  const plugin = {
    speak: vi.fn((_options: { text: string; id: number; language?: string; rate?: number }) => new Promise<{ status?: string }>((resolve) => settles.push(resolve))),
    stop: vi.fn(async () => {
      for (const settle of settles.splice(0)) settle({ status: "stopped" });
    }),
    addListener: vi.fn(async (_event: string, listener: (event: { id?: number }) => void) => {
      start = listener;
      return { remove: async () => {} };
    }),
  };
  return { plugin, typed: plugin as unknown as VoicePlugin, start: (id: number) => start?.({ id }), settles };
}

it("hands the native voice its line, starts the caption on its start event and settles on its end", async () => {
  const fake = fakePlugin();
  const voice = phoneVoiceOut(fake.typed);
  const started = vi.fn();
  const said = voice.speak("Hello there.", { language: "en-GB", rate: 1.1, onStart: started });
  await vi.waitFor(() => expect(fake.plugin.speak).toHaveBeenCalledTimes(1));
  const { id, ...rest } = fake.plugin.speak.mock.calls[0]![0];
  expect(rest).toEqual({ text: "Hello there.", language: "en-GB", rate: 1.1 });
  fake.start(id + 100);
  expect(started).not.toHaveBeenCalled();
  fake.start(id);
  expect(started).toHaveBeenCalledTimes(1);
  fake.settles.shift()!({ status: "done" });
  await expect(said).resolves.toBe("done");
});

it("stops at once, and a native failure reads as failed", async () => {
  const fake = fakePlugin();
  const voice = phoneVoiceOut(fake.typed);
  const said = voice.speak("Long answer.");
  await vi.waitFor(() => expect(fake.plugin.speak).toHaveBeenCalledTimes(1));
  voice.stop();
  await expect(said).resolves.toBe("stopped");
  fake.plugin.speak.mockRejectedValueOnce(new Error("no engine"));
  await expect(voice.speak("Hi.")).resolves.toBe("failed");
});
