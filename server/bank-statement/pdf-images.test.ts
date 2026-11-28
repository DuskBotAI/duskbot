import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { extractEmbeddedPdfImages, PdfImagesError } from "./pdf-images.ts";
import {
  sampleCheckRgb,
  sampleLogoRgb,
  sampleReconciledStatementText,
  syntheticStatementPdf,
} from "./fixture-pdf.ts";
import { pdfText } from "../pdf-text.ts";

describe("synthetic statement PDF", () => {
  it("has a readable text layer and extracts a check-sized embedded image via pdf.js", async () => {
    const check = sampleCheckRgb();
    const pdf = syntheticStatementPdf({
      pages: [sampleReconciledStatementText()],
      checkImage: check,
      extraImages: [sampleLogoRgb()],
    });
    const text = await pdfText(pdf);
    expect(text).toContain("Beginning Balance: 1000.00");
    expect(text).toContain("Check 1042");

    const dir = mkdtempSync(join(tmpdir(), "dusk-stmt-img-"));
    const result = await extractEmbeddedPdfImages(pdf, dir);
    expect(result.images).toHaveLength(1);
    expect(result.images[0]!.width).toBe(check.width);
    expect(result.images[0]!.height).toBe(check.height);
    expect(result.skipped.some((s) => s.reason === "too_small" || s.reason === "aspect")).toBe(true);
    const bytes = await readFile(result.images[0]!.path);
    expect(bytes.subarray(0, 8)).toEqual(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  });

  it("refuses silent truncate when more check images than max_images", async () => {
    const check = sampleCheckRgb();
    const pdf = syntheticStatementPdf({
      pages: [sampleReconciledStatementText()],
      checkImage: check,
    });
    const dir = mkdtempSync(join(tmpdir(), "dusk-stmt-cap-"));
    await expect(extractEmbeddedPdfImages(pdf, dir, { maxImages: 0 })).rejects.toBeInstanceOf(PdfImagesError);
  });
});
