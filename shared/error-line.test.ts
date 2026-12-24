import { describe, expect, it } from "vitest";
import { ERROR_LINE_MAX, errorSource, isErrorSource, isScrubbedErrorLine, scrubErrorLine } from "./error-line.ts";

describe("scrubErrorLine", () => {
  it("keeps an ordinary error line", () => {
    expect(scrubErrorLine("Uncaught TypeError: Cannot read properties of undefined (reading 'map')")).toBe("TypeError: Cannot read properties of undefined (reading 'map')");
  });

  it("keeps only the first non-empty line", () => {
    expect(scrubErrorLine("\nError: boom\n    at x (file.js:1:2)")).toBe("Error: boom");
  });

  it("drops the person's name from paths", () => {
    expect(scrubErrorLine("ENOENT: no such file, open /Users/alex/Library/x.json")).toBe("ENOENT: no such file, open ~/Library/x.json");
    expect(scrubErrorLine("EPERM: C:\\Users\\Jane Doe\\AppData\\x")).toBe("EPERM: ~\\AppData\\x");
    expect(scrubErrorLine("open /Users/sam failed")).toBe("open ~ failed");
    expect(scrubErrorLine("open /home/ana/.config")).toBe("open ~/.config");
  });

  it("drops emails, keys, bearer tokens and ids", () => {
    const line = scrubErrorLine("failed for person@example.com with sk-ant-abcdefghijklmnopqrstuv and Bearer abcdefghijklmnop12 id 3f2a9c1e-1111-4222-8333-444455556666 bot_9f8e7d6c5b4a39281")!;
    expect(line).not.toMatch(/person|example\.com|abcdefghijklmnop|3f2a9c1e|9f8e7d6c/);
    expect(line).toContain("<email>");
    expect(line).toContain("<id>");
  });

  it("drops query strings and foreign addresses, keeps local and dusk hosts", () => {
    expect(scrubErrorLine("Failed to fetch https://api.example.com/v1/x?token=abc&user=me")).toBe("Failed to fetch <url>");
    expect(scrubErrorLine("GET http://127.0.0.1:8799/api/bots/abc?x=1 failed")).toBe("GET http://127.0.0.1:8799 failed");
    expect(scrubErrorLine("from https://preview.dusk.bot/v1/me?a=b.")).toBe("from https://preview.dusk.bot.");
    expect(scrubErrorLine("file:///Users/sam/app.asar/index.js broke")).toBe("<url> broke");
    expect(scrubErrorLine("connect 203.0.113.9 refused")).toBe("connect <ip> refused");
  });

  it("drops quoted text that could be something typed", () => {
    expect(scrubErrorLine("SyntaxError: Unexpected token 'h', \"hello my secret\" is not valid JSON")).toBe("SyntaxError: Unexpected token 'h', \"…\" is not valid JSON");
    expect(scrubErrorLine("not found: 'my private note title'")).toBe("not found: '…'");
  });

  it("caps the length and is stable when scrubbed again", () => {
    const long = scrubErrorLine(`Error: ${"word ".repeat(80)}`)!;
    expect(long.length).toBeLessThanOrEqual(ERROR_LINE_MAX);
    expect(long.endsWith("…")).toBe(true);
    for (const raw of ["Error: x at /Users/a/b?c", "mail a@b.co 'x y' \"z\" https://x.io/?q=1 1234567", long]) {
      const once = scrubErrorLine(raw)!;
      expect(scrubErrorLine(once)).toBe(once);
      expect(isScrubbedErrorLine(once)).toBe(true);
    }
    expect(isScrubbedErrorLine("mail a@b.co")).toBe(false);
  });

  it("returns null for nothing", () => {
    expect(scrubErrorLine("   \n ")).toBeNull();
    expect(scrubErrorLine(undefined)).toBeNull();
  });
});

describe("errorSource", () => {
  it("names the script file and line without its folder or query", () => {
    expect(errorSource("http://127.0.0.1:5199/assets/index-Ab12.js?v=3", 12, 34)).toBe("index-Ab12.js:12:34");
    expect(errorSource("file:///Users/sam/Dusk Bot.app/Contents/Resources/app.asar/dist/assets/chat-x9.js", 7)).toBe("chat-x9.js:7");
  });

  it("reads the first frame of a stack", () => {
    expect(errorSource("TypeError: x\n    at run (http://127.0.0.1:5199/src/lib/chat.ts?t=1:40:9)\n    at y (z.js:1:1)")).toBe("chat.ts:40:9");
    expect(errorSource("Error: no frames here")).toBeNull();
    expect(errorSource("", 1)).toBeNull();
  });

  it("accepts only that shape", () => {
    expect(isErrorSource("chat.ts:40:9")).toBe(true);
    expect(isErrorSource("/Users/sam/chat.ts:40")).toBe(false);
  });
});
