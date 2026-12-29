import { expect, it } from "vitest";
import { loadLocalePack, localePacks, type LocaleKey } from "./index";
import en from "./en.json";

const ACCUSING = /mining|miner|crypto|abus|fraud|suspicio|violat|banned|betrug|missbrauch|verdächtig|fraude|sospech|suspei|sospett|мошен|майн|шахра|oszust|nadużyc|kötüye|gian lận|不正|違反|滥用|濫用|违规|違規|挖矿|挖礦|채굴|부정|धोखाधड़ी|माइनिंग/i;
const KEYS = (Object.keys(en) as LocaleKey[]).filter((key) => key.startsWith("trialHold."));

it("a paused trial is told in every language, without ever accusing the person", async () => {
  expect(KEYS.length).toBeGreaterThan(0);
  for (const tag of Object.keys(localePacks)) {
    const pack = tag === "en" ? en : await loadLocalePack(tag);
    for (const key of KEYS) {
      expect(pack?.[key], `${tag} ${key}`).toBeTruthy();
      expect(pack![key], `${tag} ${key}`).not.toMatch(ACCUSING);
      expect(pack![key], `${tag} ${key}`).not.toContain(String.fromCharCode(0x2014));
    }
  }
});
