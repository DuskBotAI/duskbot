import { describe, expect, it } from "vitest";
import { mendTranscript, vocabularyHints, voiceVocabulary } from "./vocabulary";

const DICTIONARY = new Set(["martin", "vessel", "motion", "ember", "cloud", "flood", "linear", "the", "call", "my", "pull", "requests"]);
const known = (word: string) => DICTIONARY.has(word);
const terms = voiceVocabulary({ bots: [{ name: "Ember" }, { name: "Marvin" }, { name: "Juno" }], person: "Siddharth Meena" });

describe("voiceVocabulary", () => {
  it("puts the person and their bots before the products, once each", () => {
    const hints = vocabularyHints(terms);
    expect(hints.slice(0, 6)).toEqual(["Siddharth Meena", "Siddharth", "Meena", "Ember", "Marvin", "Juno"]);
    expect(hints).toContain("dusk bot");
    expect(new Set(hints).size).toBe(hints.length);
    expect(vocabularyHints(voiceVocabulary({ bots: [{ name: "github" }, { name: "  " }] })).filter((h) => h.toLowerCase() === "github")).toHaveLength(1);
  });
});

describe("mendTranscript", () => {
  it("fixes spacing and case of names it hears exactly", () => {
    expect(mendTranscript("What if Duskbot could do it?", terms)).toBe("What if dusk bot could do it?");
    expect(mendTranscript("Push it to git hub.", terms)).toBe("Push it to GitHub.");
    expect(mendTranscript("move the figma review", terms, known)).toBe("move the Figma review");
    expect(mendTranscript("ask juno's opinion", terms)).toBe("ask Juno's opinion");
    expect(mendTranscript("we launch on product hunt", terms)).toBe("we launch on Product Hunt");
    expect(mendTranscript("summarized my github pull requests", terms)).toBe("summarized my GitHub pull requests");
    expect(mendTranscript("the ember glowed", voiceVocabulary({ bots: [{ name: "Ember" }] }).map((term) => ({ ...term, own: false })), known)).toBe("the ember glowed");
  });

  it("mends a near miss only where the dictionary says it is not a word", () => {
    expect(mendTranscript("summarize my JitHub pull requests", terms, known)).toBe("summarize my GitHub pull requests");
    expect(mendTranscript("Remind me to call Sidharth tomorrow.", terms, known)).toBe("Remind me to call Siddharth tomorrow.");
    expect(mendTranscript("Ask Martin about it.", terms, known)).toBe("Ask Martin about it.");
    expect(mendTranscript("the vessel deploy logs", terms, known)).toBe("the vessel deploy logs");
    expect(mendTranscript("summarize my JitHub pull requests", terms)).toBe("summarize my JitHub pull requests");
  });

  it("never joins words across punctuation and leaves everyday words to people without that name", () => {
    expect(mendTranscript("I said dusk. Bot names are fine.", terms)).toBe("I said dusk. Bot names are fine.");
    expect(mendTranscript("the ember glowed", voiceVocabulary({}), known)).toBe("the ember glowed");
    expect(mendTranscript("the ember glowed", terms, known)).toBe("the Ember glowed");
    expect(mendTranscript("", terms, known)).toBe("");
  });
});
