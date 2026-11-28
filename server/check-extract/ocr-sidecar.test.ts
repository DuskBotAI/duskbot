import { describe, expect, it } from "vitest";
import { checkOcrConfigFromEnv, runCheckOcrSidecar } from "./ocr-sidecar.ts";

describe("check OCR sidecar config", () => {
  it("defaults to off and allowlists engines", () => {
    expect(checkOcrConfigFromEnv({}).engine).toBe("off");
    expect(checkOcrConfigFromEnv({ DUSK_CHECK_OCR: "rapidocr" }).engine).toBe("rapidocr");
    expect(checkOcrConfigFromEnv({ DUSK_CHECK_OCR: "shellme" }).engine).toBe("off");
    expect(checkOcrConfigFromEnv({ DUSK_CHECK_OCR: "ollama", DUSK_CHECK_OCR_MODEL: "x" }).ollamaModel).toBe("x");
    expect(checkOcrConfigFromEnv({
      DUSK_CHECK_OCR: "rapidocr",
      DUSK_CHECK_OCR_ARGV: '["rapidocr_onnxruntime","{image}"]',
    }).argv).toEqual(["rapidocr_onnxruntime", "{image}"]);
  });

  it("returns {ran:false,reason} when off without running anything", async () => {
    await expect(runCheckOcrSidecar("/tmp/missing.png", { engine: "off" })).resolves.toEqual({
      ran: false,
      reason: "ocr_off",
    });
  });
});
