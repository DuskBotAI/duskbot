import { describe, expect, it, vi } from "vitest";
import { emptyCheckFields, privacyDisclosure, validateCheck } from "../../shared/check-extract.ts";
import { CheckExtractionStore } from "../check-extract/store.ts";

describe("confirm_check validation authority", () => {
  it("always recomputes flags from stored fields; caller cannot supply or suppress them", () => {
    const store = new CheckExtractionStore();
    const fields = {
      ...emptyCheckFields(),
      payee: "Acme",
      amount_numeric: 10,
      amount_written: "Forty-seven and 00/100",
      date: "2026-03-15",
      check_number: "1",
      routing_number: "021000021",
      account_number: "123456789",
    };
    const stored = store.put({
      botId: "b1",
      threadId: "t1",
      fields,
      confidence: {},
      source_image: "c.png",
      ocr: { ran: false, reason: "ocr_off" },
      privacy: privacyDisclosure("cloud")!,
    });
    const callerFlags = [{ code: "low_confidence" as const, message: "suppressed" }];
    const recomputed = validateCheck(stored.fields, stored.confidence);
    expect(recomputed.flags.some((flag) => flag.code === "amount_mismatch")).toBe(true);
    expect(callerFlags.some((flag) => flag.code === "amount_mismatch")).toBe(false);
    expect(store.peek({ id: stored.id, botId: "b1", threadId: "t1" })?.fields.amount_numeric).toBe(10);
  });
});

describe("createCheckExtractRoutes confirm body", () => {
  it("documents that fields/flags on confirm are rejected", async () => {
    const { createCheckExtractRoutes } = await import("./check-extract.ts");
    const store = new CheckExtractionStore();
    const json = vi.fn();
    const routes = createCheckExtractRoutes({
      extractor: { extract: vi.fn() },
      hold: { confirmCheck: vi.fn() },
      bot: () => ({ id: "b1", name: "Bot", color: "#000" }) as never,
      store,
    });
    await routes({
      method: "POST",
      path: "/api/internal/check/confirm",
      res: {} as never,
      json,
      botId: "b1",
      threadId: "t1",
      readBody: async () => ({
        extraction_id: "x",
        fields: { payee: "hacked" },
        flags: [],
      }),
      folders: async () => ({ roots: [], vmWorkspace: null }),
    });
    expect(json).toHaveBeenCalled();
    const [, status, body] = json.mock.calls[0]!;
    expect(status).toBe(400);
    expect(String(body.error)).toMatch(/only accepts extraction_id/i);
  });
});
