import { describe, expect, it, vi } from "vitest";
import { sendFeedbackDirect } from "./feedback-sheet";

describe("feedback sent straight to the team", () => {
  it("goes to the account service and platform the phone names", async () => {
    const fetcher = vi.fn(async () => new Response(JSON.stringify({ id: "dr-1" }), { status: 201 }));
    await expect(sendFeedbackDirect("Hello", [], "dana@qa.dusk.test", fetcher as unknown as typeof fetch, { origin: "https://preview.dusk.bot/", platform: "iOS" })).resolves.toEqual({ id: "dr-1" });
    const [url, init] = fetcher.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://preview.dusk.bot/api/bug-reports");
    expect(JSON.parse(init.body as string)).toMatchObject({ source: "feedback", description: "Hello", platform: "iOS, app direct", contactEmail: "dana@qa.dusk.test" });
  });
});
