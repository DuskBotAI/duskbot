import { describe, expect, it } from "vitest";
import { FRAME_USER_NAME, frameUser } from "./frame-user";

describe("the user an artifact frame sees", () => {
  it("is the per-artifact pseudonym with the real role, and nothing of the account", () => {
    const user = frameUser({ id: "Zk3pQ9vX1mN0aB7cD2eF4g", role: "editor" });
    expect(user).toEqual({ id: "Zk3pQ9vX1mN0aB7cD2eF4g", name: FRAME_USER_NAME, role: "editor" });
    expect(Object.keys(user!).sort()).toEqual(["id", "name", "role"]);
  });

  it("keeps a viewer a viewer and an owner an owner", () => {
    expect(frameUser({ id: "p1", role: "viewer" })?.role).toBe("viewer");
    expect(frameUser({ id: "p1", role: "owner" })?.role).toBe("owner");
    expect(frameUser({ id: "p1", role: "none" })?.role).toBe("viewer");
  });

  it("is nobody when signed out or the service sent no viewer", () => {
    expect(frameUser({ id: null, role: "viewer" })).toBeNull();
    expect(frameUser(undefined)).toBeNull();
  });
});
