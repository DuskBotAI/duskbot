import { describe, expect, it } from "vitest";
import { builtInVoiceKnows, callLanguage, listenLocale } from "./language";

describe("callLanguage", () => {
  it("takes the bot's own language first, then Settings > Voice, then the app's, then the computer's", () => {
    expect(callLanguage({ bot: "ru", voiceInput: "de-DE", app: "fr", device: "en-US" })).toBe("ru");
    expect(callLanguage({ voiceInput: "de-DE", app: "fr", device: "en-US" })).toBe("de-DE");
    expect(callLanguage({ voiceInput: "", app: "ru", device: "en-US" })).toBe("ru");
    expect(callLanguage({ app: null, device: "ru-RU" })).toBe("ru-RU");
    expect(callLanguage({})).toBe("en");
  });

  it("skips a value that is not a language tag", () => {
    expect(callLanguage({ bot: "auto", app: "", device: "ru-RU" })).toBe("ru-RU");
  });

  it("names the region the way speech services and voices do", () => {
    expect(callLanguage({ app: "pt-br" })).toBe("pt-BR");
    expect(callLanguage({ app: "zh-hant-tw" })).toBe("zh-Hant-TW");
    expect(callLanguage({ device: "es_MX" })).toBe("es-MX");
  });
});

describe("listenLocale", () => {
  it("listens as dictation does: the bot's language, then Settings > Voice, then on a phone the app's in its region", () => {
    expect(listenLocale({ bot: "es", voiceInput: "de-DE" })).toBe("es");
    expect(listenLocale({ voiceInput: "pt-br" })).toBe("pt-BR");
    expect(listenLocale({ phone: { app: "es", devices: ["en-US", "es-MX"] } })).toBe("es-MX");
    expect(listenLocale({ phone: { app: "pt-br", devices: ["en-US"] } })).toBe("pt-BR");
  });

  it("leaves a computer's recognizer on its own languages when nothing names one", () => {
    expect(listenLocale({})).toBeUndefined();
    expect(listenLocale({ bot: "auto", voiceInput: "" })).toBeUndefined();
  });
});

describe("builtInVoiceKnows", () => {
  it("knows English only", () => {
    expect(builtInVoiceKnows("en")).toBe(true);
    expect(builtInVoiceKnows("en-GB")).toBe(true);
    expect(builtInVoiceKnows("ru")).toBe(false);
    expect(builtInVoiceKnows("pt-BR")).toBe(false);
  });
});
