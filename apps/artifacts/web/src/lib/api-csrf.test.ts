import { describe, expect, it } from "vitest";

import { ApiError, createApi, type Transport } from "./api";

const ID = "a" + "launchplan00000000000";

/** A service whose session cookie was replaced after the page read its CSRF token, as another sign-in does. */
function rotatedSession() {
  let current = "csrf-1";
  const seen: Array<[string, string, string | undefined]> = [];
  const transport: Transport = async (method, path, _body, headers) => {
    const sent = headers?.["x-dusk-art-csrf"];
    seen.push([method, path, sent]);
    if (path === "/v1/me") return { status: 200, data: { account: { id: "u1", name: "Sid", email: "sid@example.test" }, csrf: current } };
    if (path.endsWith("/live-token")) return sent === current ? { status: 200, data: { token: "dusk_lt_x", expiresAt: 1 } } : { status: 404, data: { error: "not_found" } };
    return sent === current ? { status: 200, data: { artifact: {} } } : { status: 403, data: { error: "csrf" } };
  };
  return { transport, seen, rotate: () => { current = "csrf-2"; } };
}

describe("a stale CSRF token", () => {
  it("is read again once before a live token is refused", async () => {
    const service = rotatedSession();
    const api = createApi(service.transport);
    await api.me();
    service.rotate();
    expect((await api.liveToken(ID)).token).toBe("dusk_lt_x");
    expect(service.seen.map(([m, p, c]) => `${m} ${p} ${c ?? "-"}`)).toEqual([
      "GET /v1/me -", `POST /v1/artifacts/${ID}/live-token csrf-1`, "GET /v1/me -", `POST /v1/artifacts/${ID}/live-token csrf-2`,
    ]);
  });

  it("is read again once when a change is refused for it", async () => {
    const service = rotatedSession();
    const api = createApi(service.transport);
    await api.me();
    service.rotate();
    await expect(api.rename(ID, "Plan")).resolves.toEqual({ artifact: {} });
  });

  it("still gives up on a real refusal", async () => {
    const api = createApi(async (_m, path) => (path === "/v1/me" ? { status: 200, data: { account: null } } : { status: 404, data: { error: "not_found" } }));
    await expect(api.liveToken(ID)).rejects.toBeInstanceOf(ApiError);
  });
});
