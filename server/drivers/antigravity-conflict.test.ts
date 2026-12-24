import { describe, expect, it } from "vitest";

import { foreignAntigravityIn, foreignAntigravityRunning } from "./antigravity-conflict.ts";

const OWN = "/Users/a/Library/Application Support/duskbot/tools/antigravity-acp";

describe("foreignAntigravityIn", () => {
  it("finds the person's own Gemini and Antigravity programs", () => {
    expect(foreignAntigravityIn(["/Applications/Gemini.app/Contents/MacOS/Gemini"], OWN)).toEqual(["gemini"]);
    expect(foreignAntigravityIn(["node /opt/homebrew/lib/node_modules/@google/gemini-cli/dist/index.js"], OWN)).toEqual(["gemini"]);
    expect(foreignAntigravityIn(["/Applications/Antigravity.app/Contents/MacOS/Electron"], OWN)).toEqual(["antigravity"]);
    expect(foreignAntigravityIn(["/Applications/Antigravity IDE.app/Contents/Resources/bin/language_server_macos_arm --port 0"], OWN)).toEqual(["antigravity"]);
    expect(foreignAntigravityIn(["/Users/a/.local/bin/agy acp"], OWN)).toEqual(["antigravity"]);
  });

  it("leaves out dusk bot's own managed copy and unrelated programs", () => {
    expect(foreignAntigravityIn([`${OWN}/darwin-arm64/versions/abc/antigravity acp --gemini-dir /tmp/x`], OWN)).toEqual([]);
    expect(foreignAntigravityIn(["/usr/bin/vim notes-about-gemini.txt", "/bin/zsh", "/Applications/Agyle.app/Contents/MacOS/Agyle"], OWN)).toEqual([]);
  });

  it("claims nothing when the process list cannot be read", async () => {
    await expect(foreignAntigravityRunning({ list: async () => [] })).resolves.toEqual([]);
  });
});
