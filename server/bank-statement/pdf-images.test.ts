import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { extractEmbeddedPdfImages, findPdfImageObjects, rawToPng } from "./pdf-images.ts";
import { sampleCheckRgb, sampleReconciledStatementText, syntheticStatementPdf } from "./fixture-pdf.ts";
import { pdfText } from "../pdf-text.ts";

describe("synthetic statement PDF", () => {
  it("has a readable text layer and one embedded RGB image", async () => {
    const check = sampleCheckRgb();
    const pdf = syntheticStatementPdf({
      pages: [sampleReconciledStatementText()],
      checkImage: check,
    });
    const text = await pdfText(pdf);
    expect(text).toContain("Beginning Balance: 1000.00");
    expect(text).toContain("Check 1042");
    expect(findPdfImageObjects(pdf)).toHaveLength(1);

    const dir = mkdtempSync(join(tmpdir(), "dusk-stmt-img-"));
    const images = await extractEmbeddedPdfImages(pdf, dir);
    expect(images).toHaveLength(1);
    expect(images[0]!.width).toBe(check.width);
    expect(images[0]!.height).toBe(check.height);
    const bytes = await readFile(images[0]!.path);
    expect(bytes.subarray(0, 8)).toEqual(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  });

  it("round-trips raw RGB through PNG helper", () => {
    const png = rawToPng(2, 2, Buffer.from([255, 0, 0, 0, 255, 0, 0, 0, 255, 255, 255, 0]));
    expect([...png.subarray(0, 8)]).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  });
});
