import { describe, expect, it } from "vitest";

import { accountingIdempotencyKey } from "./accounting-provider.ts";

describe("accountingIdempotencyKey", () => {
  it("includes realm, kind, check#, cents, and date", () => {
    expect(
      accountingIdempotencyKey({
        realmId: "123",
        kind: "purchase_check",
        check_number: "1042",
        amount: 42.5,
        date: "2024-06-01",
      }),
    ).toBe("123|purchase_check|1042|4250|2024-06-01");
  });
});
