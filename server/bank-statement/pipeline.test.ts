import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import type { Extractor } from "../extractor/index.ts";
import { ingestBankStatement } from "./pipeline.ts";
import { sampleCheckRgb, sampleReconciledStatementText, syntheticStatementPdf } from "./fixture-pdf.ts";

describe("ingestBankStatement", () => {
  it("parses, extracts the embedded check, links by stub fields, and reconciles", async () => {
    const root = mkdtempSync(join(tmpdir(), "dusk-stmt-"));
    const pdfPath = join(root, "statement.pdf");
    const imagesDir = join(root, "checks");
    writeFileSync(
      pdfPath,
      syntheticStatementPdf({
        pages: [sampleReconciledStatementText()],
        checkImage: sampleCheckRgb(),
      }),
    );

    const extractor: Pick<Extractor, "extract"> = {
      extract: vi.fn(async () => {
        throw new Error("vision should not run when stubChecks is set");
      }),
    };

    const result = await ingestBankStatement(extractor, {
      pdfPath,
      sourcePdf: "statement.pdf",
      imagesDir,
      imagesRel: "checks",
      runChecks: true,
      stubChecks: new Map([
        [
          "checks/check-01.png",
          { source_image: "checks/check-01.png", check_number: "1042", amount_numeric: 47, date: "2026-03-05", payee: "Acme Supplies" },
        ],
      ]),
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.reconcile.ok).toBe(true);
    expect(result.value.images).toHaveLength(1);
    expect(result.value.links.links[0]).toMatchObject({ line_index: 0, kind: "check_number" });
    expect(result.value.summary).toMatchObject({
      line_count: 4,
      reconcile: expect.objectContaining({ ok: true }),
    });
    expect(extractor.extract).not.toHaveBeenCalled();
  });

  it("runs the check vision pipeline when stubs are absent", async () => {
    const root = mkdtempSync(join(tmpdir(), "dusk-stmt-vis-"));
    const pdfPath = join(root, "statement.pdf");
    const imagesDir = join(root, "checks");
    writeFileSync(
      pdfPath,
      syntheticStatementPdf({
        pages: [sampleReconciledStatementText()],
        checkImage: sampleCheckRgb(),
      }),
    );
    const extractor: Pick<Extractor, "extract"> = {
      extract: vi.fn(async () => ({
        ok: true as const,
        provider: "workersai" as const,
        latencyMs: 1,
        values: {
          payee: "Acme Supplies",
          amount_numeric: 47,
          amount_written: "Forty-seven and 00/100",
          date: "2026-03-05",
          check_number: "1042",
          routing_number: "021000021",
          account_number: "999991234",
          payee_confidence: 0.9,
          amount_numeric_confidence: 0.9,
          check_number_confidence: 0.9,
          date_confidence: 0.9,
        },
      })),
    };
    const result = await ingestBankStatement(extractor, {
      pdfPath,
      sourcePdf: "statement.pdf",
      imagesDir,
      imagesRel: "checks",
      today: "2026-03-20",
      ocr: false,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(extractor.extract).toHaveBeenCalledOnce();
    expect(result.value.checks[0]?.fields?.account_number_masked).toBe("••••1234");
    expect(result.value.checks[0]?.fields?.account_number).toBe("••••1234");
    expect(result.value.links.links[0]?.line_index).toBe(0);
    expect(result.value.reconcile.ok).toBe(true);
  });
});
