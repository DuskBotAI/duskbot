import { describe, expect, it } from "vitest";

import { t } from "@/lib/i18n";
import type { LocaleKey } from "@/locales";

describe("the skill rows' words", () => {
  it("come from the catalog, so a translated app says them in its language", () => {
    // The origin badge and the line under it were written into the component, so every language but English
    // showed them in English. The catalog is the source of truth for a string.
    const keys: LocaleKey[] = ["skills.origin.library", "skills.origin.private", "skills.archived.hint", "skills.used.hint"];
    for (const key of keys) {
      expect(t(key), key).toBeTruthy();
      expect(t(key), key).not.toBe(key);
    }
  });
});
