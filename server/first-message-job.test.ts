// A person's first line: a job, or only hello (first-message-job.ts)
import { describe, expect, it } from "vitest";

import { isJob, onlyGreeting } from "./first-message-job.ts";

it("reserves the greeting catalog for a hello, not agreement, a command or an orientation question", () => {
  for (const text of ["Hello Dusk!", "hi 👋", "안녕하세요", "नमस्ते", "hEy there"]) expect(onlyGreeting(text), text).toBe(true);
  for (const text of ["hi, read", "/hi", "what can you do?", "sure!", "hello, 4", "hi, 予約", "thanks", "hello there, yes"]) expect(onlyGreeting(text), text).toBe(false);
});

describe("isJob", () => {
  it("is not a job: empty, emoji, greetings, pleasantries, thanks, a bare command or a request for orientation", () => {
    for (const line of ["", "   ", "👋", "🙂🙂", "hi", "Hi!", "hey there", "hello Dusk 👋", "good morning!", "yo, what's up?",
      "Hi, how are you?", "how are you doing", "thanks!", "thank you so much", "ok", "cool, thanks", "hola", "oi, tudo bem", "안녕하세요", "test", "...",
      "/help", "help", "what can you do?", "Hi! Who are you?"]) expect(isJob(line), line).toBe(false);
  });

  it("is a job: anything actionable, alone or after a greeting, in any language", () => {
    for (const line of ["Sort my inbox every morning", "hi, can you research our competitors?", "Hey Dusk, summarize my unread email",
      "book a table for two tonight", "translate this", "remind me at 5", "/setup sort my inbox", "Hola, ordena mi bandeja de entrada",
      "매일 아침 받은편지함 정리해 줘", "weather?", "https://example.com summarize"]) expect(isJob(line), line).toBe(true);
  });

  it("keeps a short command or question after removing greetings", () => {
    for (const line of ["hi, edit", "Hey, send it", "retry", "fix!", "why?", "hola, lee", "总结", "翻訳して", "해줘"]) {
      expect(isJob(line), line).toBe(true);
    }
    for (const line of ["h", "hi!", "你好", "こんにちは", "नमस्ते", "안녕 👋", "Olá!"]) expect(isJob(line), line).toBe(false);
  });
});
