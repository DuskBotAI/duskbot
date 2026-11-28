import { describe, expect, it, vi } from "vitest";
import type { Extractor } from "../extractor/index.ts";
import { extractCheckFields } from "./pipeline.ts";

describe("extractCheckFields", () => {
  it("validates vision values and masks account numbers for chat", async () => {
    const extractor: Pick<Extractor, "extract"> = {
      extract: vi.fn(async () => ({
        ok: true as const,
        provider: "workersai" as const,
        latencyMs: 1,
        values: {
          payee: "Acme Supplies",
          amount_numeric: 47,
          amount_written: "Forty-seven and 00/100",
          date: "2026-03-15",
          memo: null,
          check_number: "1042",
          payer_bank: "Example Bank",
          micr_line: "⑆021000021⑆ 123456789 ⑈1042",
          routing_number: "021000021",
          account_number: "123456789",
          payee_confidence: 0.9,
          amount_numeric_confidence: 0.9,
          amount_written_confidence: 0.85,
          date_confidence: 0.9,
          check_number_confidence: 0.9,
          routing_number_confidence: 0.9,
          account_number_confidence: 0.8,
        },
      })),
    };
    const result = await extractCheckFields(extractor, {
      imagePath: "/tmp/synthetic-check.png",
      sourceImage: "checks/synthetic.png",
      image: { mime: "image/png", data: "aaaa" },
      today: "2026-03-20",
      ocr: false,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.ok).toBe(true);
    expect(result.value.safe_for_chat.account_number_masked).toBe("••••6789");
    expect(result.value.fields.account_number).toBe("123456789");
    expect(result.value.review.fields.account_number).toBe("••••6789");
    expect(result.value.written_as_cents).toBe(4700);
    expect(result.value.ocr_sidecar).toEqual({ ran: false, reason: "ocr_off" });
    expect(result.value.privacy?.mode).toBe("cloud");
    expect(result.value.privacy?.disclosure).toMatch(/Decision\/extraction/i);
  });

  it("flags amount mismatches without inventing a winner", async () => {
    const extractor: Pick<Extractor, "extract"> = {
      extract: vi.fn(async () => ({
        ok: true as const,
        provider: "workersai" as const,
        latencyMs: 1,
        values: {
          payee: "Acme",
          amount_numeric: 10,
          amount_written: "Forty-seven and 00/100",
          date: "2026-03-15",
          check_number: "1",
          routing_number: "021000021",
        },
      })),
    };
    const result = await extractCheckFields(extractor, {
      imagePath: "/tmp/x.png",
      sourceImage: "x.png",
      image: { mime: "image/png", data: "aa" },
      today: "2026-03-20",
      ocr: false,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.ok).toBe(false);
    expect(result.value.flags.some((flag) => flag.code === "amount_mismatch")).toBe(true);
    expect(result.value.written_as_number).toBe(47);
  });

  it("refuses cloud extractors in local-only mode", async () => {
    const extractor: Pick<Extractor, "extract"> = {
      extract: vi.fn(async () => ({
        ok: true as const,
        provider: "workersai" as const,
        latencyMs: 1,
        values: { payee: "A", amount_numeric: 1, amount_written: "One and 00/100", date: "2026-03-15" },
      })),
    };
    const result = await extractCheckFields(extractor, {
      imagePath: "/tmp/x.png",
      sourceImage: "x.png",
      image: { mime: "image/png", data: "aa" },
      today: "2026-03-20",
      ocr: false,
      localOnly: true,
      extractorProvider: "workersai",
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.status).toBe(409);
    expect(result.error).toMatch(/Local-only/i);
  });
});
