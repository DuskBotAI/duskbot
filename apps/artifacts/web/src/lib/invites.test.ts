import { describe, expect, it } from "vitest";

import { createApi, type Transport } from "./api";
import type { ArtifactListItem, PendingInvite } from "./contract";
import { joinAccepted, withoutInvite } from "./invites";

const invite = (id: string): PendingInvite => ({ id, title: id, kind: "doc", role: "viewer", owner: { name: "Maya" }, invitedBy: { name: "Maya" }, invitedAt: 1 });
const item = (id: string) => ({ id, title: id }) as ArtifactListItem;

describe("pending invites", () => {
  it("drops the one answered and keeps the order of the rest", () => {
    expect(withoutInvite([invite("a"), invite("b"), invite("c")], "b").map((i) => i.id)).toEqual(["a", "c"]);
    expect(withoutInvite([invite("a")], "zzz").map((i) => i.id)).toEqual(["a"]);
  });

  it("puts an accepted artifact first, without a duplicate", () => {
    expect(joinAccepted([item("x"), item("y")], item("y")).map((a) => a.id)).toEqual(["y", "x"]);
    expect(joinAccepted(null, item("z")).map((a) => a.id)).toEqual(["z"]);
  });

  it("lists, accepts and declines on the shared routes, sending the csrf header on both answers", async () => {
    const calls: string[] = [];
    const sent: Array<Record<string, string> | undefined> = [];
    const transport: Transport = async (method, path, _body, headers) => {
      calls.push(`${method} ${path}`);
      sent.push(headers);
      if (path === "/v1/me") return { status: 200, data: { account: null, csrf: "tok" } };
      if (path === "/v1/artifact-invites") return { status: 200, data: { invites: [invite("a")] } };
      return { status: 200, data: path.endsWith("/decline") ? { ok: true } : { artifact: item("a") } };
    };
    const api = createApi(transport);
    await api.me();
    expect((await api.pending()).invites.map((i) => i.id)).toEqual(["a"]);
    expect((await api.acceptInvite("a")).artifact.id).toBe("a");
    expect(await api.declineInvite("b")).toEqual({ ok: true });
    expect(calls).toEqual(["GET /v1/me", "GET /v1/artifact-invites", "POST /v1/artifacts/a/invite/accept", "POST /v1/artifacts/b/invite/decline"]);
    expect(sent.slice(2).map((h) => h?.["x-dusk-art-csrf"])).toEqual(["tok", "tok"]);
  });
});
