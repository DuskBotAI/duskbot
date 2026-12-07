// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from "vitest";

import { bestSystemVoice, SystemListener } from "./fallback";

afterEach(() => { delete (window as { duskDesktop?: unknown }).duskDesktop; });

it("a bot's call language reaches the computer's recognizer, and Auto-detect sends none", () => {
  const speechStart = vi.fn(async () => {});
  (window as { duskDesktop?: unknown }).duskDesktop = { speechStart, speechStop: vi.fn(async () => {}), onSpeechTranscript: () => () => {}, onSpeechEnd: () => () => {} };
  new SystemListener(() => {}, "de").start();
  new SystemListener(() => {}).start();
  new SystemListener(() => {}, undefined, ["Juno", "dusk bot"]).start();
  expect(speechStart.mock.calls).toEqual([[{ endpointMs: 800, locale: "de" }], [{ endpointMs: 800 }], [{ endpointMs: 800, vocabulary: ["Juno", "dusk bot"] }]]);
});

it("the computer's voice for a call speaks the bot's call language when one is installed", () => {
  const voice = (name: string, lang: string) => ({ name, lang, localService: true, default: false, voiceURI: name }) as SpeechSynthesisVoice;
  const voices = [voice("Samantha", "en-US"), voice("Anna", "de-DE")];
  expect(bestSystemVoice(voices, "de")?.name).toBe("Anna");
  expect(bestSystemVoice(voices, "en-US")?.name).toBe("Samantha");
});
