import { describe, expect, it } from "vitest";
import { MIN_MOBILE_APP_LEVEL, MOBILE_APP_LEVEL, phoneTooOld } from "../../../shared/server-api";
import { storeUrl } from "./phone-update";

describe("phone and server versions", () => {
  it("this build is never too old for this build's own server", () => {
    expect(MIN_MOBILE_APP_LEVEL).toBeLessThanOrEqual(MOBILE_APP_LEVEL);
    expect(phoneTooOld({ capabilities: { minMobile: MIN_MOBILE_APP_LEVEL } })).toBe(false);
  });

  it("is too old only when the server says a higher level, never when it says nothing usable", () => {
    expect(phoneTooOld({ capabilities: { minMobile: MOBILE_APP_LEVEL + 1 } })).toBe(true);
    for (const said of [null, {}, { capabilities: {} }, { capabilities: { minMobile: "9" } }, { capabilities: { minMobile: 1.5 } }]) expect(phoneTooOld(said)).toBe(false);
  });

  it("sends each phone to its own store, and to the download page until the iPhone app has a store id", () => {
    expect(storeUrl("android")).toBe("https://dusk.bot/download#android");
    expect(storeUrl("ios", "1234567890")).toBe("https://apps.apple.com/app/id1234567890");
    expect(storeUrl("ios", null)).toBe("https://dusk.bot/download");
    expect(storeUrl("ios"), "the listed iPhone app").toBe("https://apps.apple.com/app/id6834725640");
    expect(storeUrl("web")).toBe("https://dusk.bot/download");
  });
});

describe("how this phone and its place fit", () => {
  it("is the phone that is old when the place serves only newer phones, the place when it speaks an older API, and fine when it says nothing", async () => {
    const { placeCompat } = await import("./phone-update");
    const { MIN_SERVER_API_LEVEL } = await import("../../../shared/server-api");
    expect(placeCompat({ capabilities: { api: MIN_SERVER_API_LEVEL, minMobile: MOBILE_APP_LEVEL + 1 } })).toBe("phone_old");
    expect(placeCompat({ capabilities: { api: MIN_SERVER_API_LEVEL - 1, minMobile: 1 } })).toBe("place_old");
    expect(placeCompat({ capabilities: { api: MIN_SERVER_API_LEVEL, minMobile: 1 } })).toBe("ok");
    // a server from before levels, or one that didn't answer, never locks anyone out
    for (const said of [null, {}, { capabilities: {} }]) expect(placeCompat(said)).toBe("ok");
  });

  it("a place that speaks a newer API than this phone is ahead of it, and says so instead of guessing", async () => {
    const { placeCompat } = await import("./phone-update");
    const { SERVER_API_LEVEL } = await import("../../../shared/server-api");
    expect(placeCompat({ capabilities: { api: SERVER_API_LEVEL + 1 } })).toBe("place_new");
    expect(placeCompat({ capabilities: { api: SERVER_API_LEVEL } })).toBe("ok");
  });
});
