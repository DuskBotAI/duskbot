import { describe, expect, it } from "vitest";
import { checkOcrConfigFromEnv, runCheckOcrSidecar } from "./ocr-sidecar.ts";

describe("check OCR sidecar config", () => {
  it("defaults to off", () => {
    expect(checkOcrConfigFromEnv({}).engine).toBe("off");
    expect(checkOcrConfigFromEnv({ DUSK_CHECK_OCR: "rapidocr" }).engine).toBe("rapidocr");
    expect(checkOcrConfigFromEnv({ DUSK_CHECK_OCR: "ollama", DUSK_CHECK_OCR_MODEL: "x" }).ollamaModel).toBe("x");
  });

  it("returns null when off without running anything", async () => {
    expect(await runCheckOcrSidecar("/tmp/missing.png", { engine: "off" })).toBeNull();
  });
});
