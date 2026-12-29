import { describe, expect, it } from "vitest";

import { InstallFailure, installFailureLog, installFailureReason } from "./install-failure.ts";

const coded = (message: string, code: string) => Object.assign(new Error(message), { code });

describe("installFailureReason", () => {
  it("keeps the reason an installer tagged, even under a wrapper", () => {
    expect(installFailureReason(new InstallFailure("conflict", "x"))).toBe("conflict");
    expect(installFailureReason(new Error("outer", { cause: new InstallFailure("disk", "inner") }))).toBe("disk");
  });

  it("reads undici's hidden socket error as the network", () => {
    expect(installFailureReason(new TypeError("fetch failed", { cause: coded("getaddrinfo ENOTFOUND storage.googleapis.com", "ENOTFOUND") }))).toBe("network");
    expect(installFailureReason(new TypeError("fetch failed", { cause: coded("other side closed", "UND_ERR_SOCKET") }))).toBe("network");
  });

  it("names a full disk, a refused write and a damaged download", () => {
    expect(installFailureReason(coded("ENOSPC: no space left on device, write", "ENOSPC"))).toBe("disk");
    expect(installFailureReason(coded("EACCES: permission denied, mkdir", "EACCES"))).toBe("permission");
    expect(installFailureReason(new Error("The download failed its SHA-512 checksum check."))).toBe("checksum");
  });

  it("reads the code npm or an installer only printed, and an AI that does not start", () => {
    expect(installFailureReason(new Error("npm could not install x on this server.\nnpm error code EPERM\nnpm error syscall rename"))).toBe("permission");
    expect(installFailureReason(new Error("npm could not install x on this server.\nnpm error code EBUSY"))).toBe("permission");
    expect(installFailureReason(new Error("npm could not install x on this server.\nnpm error code ENOTFOUND"))).toBe("network");
    expect(installFailureReason(new Error("npm could not install x on this server.\nnpm error code SELF_SIGNED_CERT_IN_CHAIN"))).toBe("network");
    expect(installFailureReason(new Error("npm installed x, but `codex` does not start: dyld: Symbol not found"))).toBe("start");
    expect(installFailureReason(new Error("npm could not install x on this server.\nnpm error code E404"))).toBe("other");
  });

  it("leaves the unknown as other", () => {
    expect(installFailureReason(new Error("something odd"))).toBe("other");
    expect(installFailureReason("text")).toBe("other");
  });

  it("logs the reason with every cause in the chain", () => {
    const line = installFailureLog("antigravity", "network", new TypeError("fetch failed", { cause: coded("getaddrinfo ENOTFOUND", "ENOTFOUND") }));
    expect(line).toBe("install: antigravity failed (network): fetch failed <- getaddrinfo ENOTFOUND [ENOTFOUND]");
  });
});
