import { describe, expect, it } from "vitest";
import type { ConfigStatus } from "@/state/store";
import { botsHaveNoVoice } from "@/lib/local-voice";
import { botVoiceKey } from "./VoiceServerRows";

type Tts = NonNullable<ConfigStatus["tts"]>;
const tts = (over: Partial<Tts>): Tts => ({ configured: false, ready: false, voice: "", ...over });

describe("botsHaveNoVoice", () => {
  it("speaks up when the bots' server has no key and no computer voice standing in", () => {
    expect(botsHaveNoVoice(tts({ provider: "elevenlabs" }))).toBe(true);
  });

  it("stays quiet when the server can speak somehow", () => {
    expect(botsHaveNoVoice(undefined)).toBe(false);
    expect(botsHaveNoVoice(tts({ provider: "elevenlabs", configured: true }))).toBe(false);
    expect(botsHaveNoVoice(tts({ provider: "elevenlabs", included: true }))).toBe(false);
    expect(botsHaveNoVoice(tts({ provider: "fish", standIn: "system" }))).toBe(false);
  });
});

describe("botVoiceKey", () => {
  it("asks for the key the chosen service needs", () => {
    expect(botVoiceKey(tts({ provider: "elevenlabs" }))).toEqual({ id: "elevenlabs" });
    expect(botVoiceKey(tts({ provider: "fish" }))).toEqual({ id: "fishAudio" });
    expect(botVoiceKey(tts({ provider: "cartesia" }))).toEqual({ id: "cartesia" });
    expect(botVoiceKey(tts({}))).toEqual({ id: "elevenlabs" });
  });

  it("switches a keyless choice to ElevenLabs along with the key", () => {
    expect(botVoiceKey(tts({ provider: "chatterbox" }))).toEqual({ id: "elevenlabs", switchTo: "elevenlabs" });
    expect(botVoiceKey(tts({ provider: "system" }))).toEqual({ id: "elevenlabs", switchTo: "elevenlabs" });
  });

  it("asks for the picked service's key and switches to it only when another is in use", () => {
    expect(botVoiceKey(tts({ provider: "elevenlabs" }), "gemini")).toEqual({ id: "geminiTts", switchTo: "gemini" });
    expect(botVoiceKey(tts({ provider: "gemini" }), "gemini")).toEqual({ id: "geminiTts" });
  });
});
