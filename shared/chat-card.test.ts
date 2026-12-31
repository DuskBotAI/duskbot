import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { compileFormula, nameKey, reckon, type FormulaName } from "./card-formula.ts";
import { CARD_LIMITS, cardBlocks, cardLines, cardsAsText, cardValues, formatQuantity, isCardFence, parseCard, type Card, type CardItem } from "./chat-card.ts";

const items = (source: string): CardItem[] => parseCard(source)?.items ?? [];
const kinds = (source: string) => items(source).map((item) => item.kind);
const live = (card: Card, moves: Record<string, number> = {}): Record<string, number> => {
  const values = cardValues(card, new Map(Object.entries(moves).map(([name, value]) => [nameKey(name), value])));
  return Object.fromEntries(card.items.flatMap((item) => (item.kind === "result" ? [[item.label, values.get(item.key) ?? NaN]] : [])));
};

/** Every reply five small models gave to 20 everyday asks and 8 where a card is wrong, over seven rounds of the prompt, the last four inside dusk's
 * whole system prompt. */
const REPLIES: Record<string, Record<string, Record<string, string>>> = JSON.parse(readFileSync(new URL("./fixtures/chat-card-replies.json", import.meta.url), "utf8"));
const every = Object.values(REPLIES).flatMap((round) => Object.values(round).flatMap((model) => Object.values(model)));
const bodies = every.flatMap((reply) => cardBlocks(reply).flatMap((block) => (block.body === undefined ? [] : [block.body])));

describe("parseCard", () => {
  it("reads each kind of line", () => {
    expect(kinds("# Trip\nGate: B12\nPaid: 3/5\nRain: Mon 2, Tue 8, Wed 4\n- [x] Pack\nNights: 1 to 7, 3\nCost = Nights * 140 €\nTake a coat.\n[Show hotels]"))
      .toEqual(["title", "fact", "progress", "chart", "step", "slider", "result", "text", "button"]);
  });

  it("takes the spellings models reach for", () => {
    expect(items("**Label**: value")).toEqual([{ kind: "fact", label: "Label", value: "value" }]);
    expect(items("- **Label:** value")).toEqual([{ kind: "fact", label: "Label", value: "value" }]);
    expect(items("> Label：value\r\n✅ Done\r\n* [ ] Later")).toEqual([
      { kind: "fact", label: "Label", value: "value" }, { kind: "step", text: "Done", done: true }, { kind: "step", text: "Later", done: false },
    ]);
    expect(kinds("| Item | Cost |\n|---|---|\n| Rent | $900 |")).toEqual(["table"]);
    expect(items("الغداء: دجاج مشوي")).toEqual([{ kind: "fact", label: "الغداء", value: "دجاج مشوي" }]);
    expect(kinds("[Yes](#) [No](no)\nA: 1")).toEqual(["button", "button", "fact"]);
  });

  it("tells a measure from a date, a list and opening hours", () => {
    expect(kinds("Due: 12/26\nTime: 10:30\nHours: 9 to 17\nFlour: 1/2 cup\nShop: 2 eggs, 100 g flour, 1 lemon\nInflation: 3%")).toEqual(Array(6).fill("fact"));
    expect(items("Sales: 1,200, 3,400, 2,100")[0]).toMatchObject({ points: [{ value: 1200 }, { value: 3400 }, { value: 2100 }] });
    expect(items("Rent: $1,500 (50%)")[0]).toMatchObject({ kind: "progress", ratio: 0.5, value: "$1,500 (50%)" });
    expect(items("Needs (50%): $2,100")[0]).toMatchObject({ kind: "progress", label: "Needs", value: "$2,100 (50%)" });
  });

  it("draws one number a line over a week as a chart", () => {
    expect(items("Mon: 8,200\nTue: 5,400\nWed: 10,300\nThu: 7,600")).toMatchObject([{ kind: "chart", points: [{ label: "Mon", value: 8200 }, {}, {}, {}] }]);
  });

  it("shows a slider nothing uses as a plain value, and as a slider while the card is still being written", () => {
    expect(items("Monthly: $50 to $1,000, $200\nTotal: $13,600")[0]).toEqual({ kind: "fact", label: "Monthly", value: "$200 ($50 – $1,000)" });
    expect(items("Years: 1 to 10, 5\nMonthly = Loan * monthly rate")[0]).toEqual({ kind: "fact", label: "Years", value: "5 (1 – 10)" });
    expect(items("Water: 0 to 8, 5")[0]).toMatchObject({ kind: "progress", value: "5/8" });
    expect(parseCard("Monthly: $50 to $1,000, $200", { open: true })!.items[0]!.kind).toBe("slider");
    expect(parseCard("Hours: 9 to 17", { open: true })!.items[0]!.kind).toBe("fact");
  });

  it("keeps a formula it cannot reckon as text", () => {
    expect(items("Total = Bill * rate\nPeople: 4").map((item) => item.kind)).toEqual(["text", "fact"]);
    expect(cardLines(parseCard("Total = Bill * rate\nPeople: 4")!)).toContain("Total = Bill * rate");
    expect(cardLines(parseCard("Monthly: $50\nBalance = monthly savings growth formula")!)).toContain("Balance: monthly savings growth formula");
  });

  it("drops a key that asks for what is already live, and a still copy of a moving number", () => {
    expect(kinds("Bill: 10 to 90, 50\nTotal = Bill * 2\nTotal = 100\n[Recalculate] [Calculate range]\n[Explain it]")).toEqual(["slider", "result", "button"]);
    expect(kinds("Bill: $50\n[Calculate]")).toEqual(["fact", "button"]);
  });

  it("holds its caps, with the rest as text", () => {
    expect(kinds("A: 1\n[a1] [b1] [c1] [d1]")).toEqual(["fact", "button", "button", "button", "text"]);
    const many = Array.from({ length: 30 }, (_, index) => `Fact number ${index}: word`).join("\n");
    expect(items(many).filter((item) => item.kind === "fact")).toHaveLength(CARD_LIMITS.rows);
    expect(cardLines(parseCard(many)!).join("\n")).toContain("Fact number 29: word");
  });

  it("is no card when the block is prose or code", () => {
    for (const source of ["", "\n\n", "Just a sentence.", "# Only a title", "{\n \"a\": 1 }", "<div class=\"x\">hi</div>", "const a = 1;\nlet b = 2;", "x: 1\n".repeat(2000)]) expect(parseCard(source)).toBeNull();
  });
});

describe("formulas", () => {
  const names = (...list: (FormulaName | string)[]) => new Map(list.map((name) => (typeof name === "string" ? { label: name } : name)).map((name) => [nameKey(name.label), name]));
  const run = (source: string, values: Record<string, number> = {}, given = names(...Object.keys(values))) =>
  {
    const formula = compileFormula(source, given);
    return formula && reckon(formula.sum, new Map(Object.entries(values).map(([name, value]) => [nameKey(name), value])));
  };

  it("reckons in the usual order", () => {
    expect(run("2 + 3 * 4 ^ 2 / 8")).toBe(8);
    expect(run("-2^2")).toBe(-4);
    expect(run("2^3^2")).toBe(512);
    expect(run("(1 + 2) × 3 − 4 ÷ 2")).toBe(7);
    expect(run("17 % 5")).toBe(2);
    expect(run("max(3, 1,200) + round(2.345, 2) + sqrt(16)")).toBeCloseTo(206.35);
  });

  it("finds a name written with its unit or its % sign", () => {
    expect(run("Loan term (years) * 12", { "Loan term (years)": 5 })).toBe(60);
    const card = parseCard("Bill: $10 to $500, $85\nTip %: 10% to 30%, 18\nTip = Bill * Tip %\nTotal = Bill + Tip")!;
    expect(cardLines(card)).toEqual(["Bill: $85", "Tip %: 18%", "Tip: $15.30", "Total: $100.30"]);
    const hundred = parseCard("Bill: $10 to $500, $85\nTip %: 0 to 30, 18\nTip = Bill * Tip % / 100\nTotal = Bill + Tip")!;
    expect(cardLines(hundred).slice(2)).toEqual(["Tip: $15.30", "Total: $100.30"]);
  });

  it("finds names however they are written", () => {
    expect(run("loan_amount * 2", { "Loan amount ($)": 5 })).toBe(10);
    expect(run("LoanAmount * 2", { "Loan amount": 5 })).toBe(10);
    expect(run("Total / people", { Total: 90, "Number of people": 3 })).toBe(30);
    expect(run("2 Weight / Height²", { Weight: 8, Height: 2 })).toBe(4);
  });

  it("reads percentages the way each model writes them", () => {
    const given = names("Bill", { label: "Tip", percent: true });
    for (const source of ["Bill * (1 + Tip / 100)", "Bill * (1 + Tip)", "Bill * (1 + Tip%)", "Bill + Bill * Tip * 0.01", "Bill + Tip%", "Bill + 18% of Bill", "Bill + 18%"]) {
      expect(run(source, { Bill: 50, Tip: 18 }, given), source).toBeCloseTo(59);
    }
  });

  it("takes an angle in degrees unless the formula turns it itself", () => {
    const given = names({ label: "Angle", degrees: true });
    expect(run("20^2 * sin(2*Angle) / 9.8 m", { Angle: 45 }, given)).toBeCloseTo(40.816);
    expect(run("20^2 * sin(2 * Angle * π / 180) / 9.8", { Angle: 45 }, given)).toBeCloseTo(40.816);
    expect(run("sin(30)")).toBeCloseTo(0.5);
    expect(run("atan(1)")).toBeCloseTo(45);
  });

  it("refuses everything else", () => {
    for (const source of ["alert(1)", "constructor", "a.b", "1 +", "(1", "2 3", "x => 1", "__proto__", "toString()", "1; 2", "(".repeat(300), "A".repeat(400)]) expect(compileFormula(source, names()), source).toBeNull();
  });
});

describe("live results", () => {
  it("carries the unit written after the arithmetic, and never rounds what the person set", () => {
    const card = parseCard("Distance: 50 to 800 km, 300\nSpeed: 60 to 130 km/h, 100\nLitres: 4 to 9, 6.25\nTime = Distance / Speed hours\nFuel = Distance * Litres / 100 litres\nCost = Fuel * $1.80\nPace (min/km) = 60 / Speed")!;
    expect(cardLines(card)).toEqual(["Distance: 300 km", "Speed: 100 km/h", "Litres: 6.25", "Time: 3 hours", "Fuel: 18.8 litres", "Cost: $33.75", "Pace: 0.6 min/km"]);
  });

  it("follows the sliders through a chain of formulas", () => {
    const card = parseCard("Bill: $10 to $200, $60\nTip: 0% to 30%, 18%\nPeople: 1 to 10, 2\nTotal = Bill * (1 + Tip)\nEach = Total / People")!;
    expect(live(card)).toEqual({ Total: expect.closeTo(70.8), Each: expect.closeTo(35.4) });
    expect(live(card, { People: 4 }).Each).toBeCloseTo(17.7);
    expect(cardLines(card)).toContain("Each: $35.40");
  });

  it("matches the loan formula's known answer", () => {
    const card = parseCard("Loan: $5,000 to $50,000, $20,000\nRate: 1% to 15%, 6%\nYears: 1 to 10, 5\nr = Rate / 1200\nn = Years * 12\nMonthly = Loan * r / (1 - (1 + r)^(-n))")!;
    expect(live(card).Monthly).toBeCloseTo(386.66, 2);
    expect(cardLines(card).some((line) => line.startsWith("r:"))).toBe(false);
  });

  it("writes a result nobody can reckon as a dash", () => {
    expect(formatQuantity(1 / 0, "$", "")).toBe("–");
    expect(formatQuantity(-12.5, "$", "")).toBe("-$12.50");
    expect(formatQuantity(53.475, "$", "")).toBe("$53.48");
    expect(formatQuantity(1234567.8, "", "km")).toBe("1,234,568 km");
    expect([40.816, 386.7, 5.256, 0.12345, 40].map((value) => formatQuantity(value, "", "m"))).toEqual(["40.8 m", "387 m", "5.26 m", "0.123 m", "40 m"]);
  });
});

describe("a reply holding cards", () => {
  it("knows its fence by its near misses and never takes a code block", () => {
    for (const lang of ["card", "Card", "cards", "ui", "chat-card", "card:"]) expect(isCardFence(lang), lang).toBe(true);
    for (const lang of ["", "js", "json", "html", "css", "yaml", "text", "tsx", "markdown", "scorecard", "cardano", "uix"]) expect(isCardFence(lang), lang).toBe(false);
    const code = "```js\nAngle: 1\n```\n\n~~~yaml\ncard: 1\n```card\nA: 1\n```\n~~~";
    expect(cardsAsText(code)).toBe(code);
  });

  it("reads outside the app as plain lines", () => {
    expect(cardsAsText("Here you go:\n\n```card\n# Dinner\nBill: $60\n- [x] Book\n[Split it]\n```\nAnything else?"))
      .toBe("Here you go:\n\n**Dinner**\nBill: $60\n☑ Book\n→ Split it\n\nAnything else?");
    expect(cardsAsText("```card # Dinner\nBill: $60")).toBe("**Dinner**\nBill: $60");
    expect(cardsAsText("```card\nonly words\n```")).toBe("only words");
  });

  it("takes in buttons written just below the card", () => {
    expect(cardBlocks("```card\nA: 1\n```\n\n[Show hotels]\n\nBye")).toMatchObject([{ kind: "card", body: "A: 1\n[Show hotels]" }, { kind: "markdown" }]);
    expect(cardBlocks("```card\nA: 1\n```\nHow is that?\n\n[Fine] [Change it]")).toMatchObject([{ body: "A: 1" }, { text: "How is that?\n\n" }, { body: "[Fine] [Change it]" }]);
    expect(cardBlocks("See [the page](https://a.b)\n[ok]")).toHaveLength(1);
  });
});

describe("any text at all", () => {
  const letters = (text: string) => text.match(/\p{L}{2,}/gu) ?? [];
  /** A line's words must be in the drawn card, unless the line became something that moves. */
  function check(source: string) {
    parseCard(source, { open: true });
    const card = parseCard(source);
    if (!card) return;
    const drawn = new Set(letters(cardLines(card).join("\n")));
    const moving = card.items.flatMap((item) => (item.kind === "slider" || item.kind === "result" ? [item.label] : []));
    const lost = source.split("\n").filter((line) => !/[=≈≅]|^\W*(?:title|buttons?|actions?|options?|calculate|recalculate|reset|update)\b| (?:to|of) [^,]*,/i.test(line) && !moving.some((label) => line.includes(label)))
      .flatMap(letters).filter((word) => !drawn.has(word));
    expect(lost, JSON.stringify(source)).toEqual([]);
  }

  it("draws every real reply, cut at every character, without losing a word", () => {
    expect(bodies.length).toBeGreaterThan(150);
    for (const body of bodies) check(body);
    for (const body of bodies.filter((_, index) => index % 4 === 0)) for (let end = 0; end <= body.length; end++) check(body.slice(0, end));
  }, 60_000);

  it("survives noise", () => {
    const bits = ["#", " ", "\n", ":", "=", "[", "]", "(", ")", "x", "-", "*", "|", "%", "$", "0", "12", "3.5", ",", " to ", "sin", "ab", "é", "شمس", "😀", "`", "```", "\r\n", "/", "^", "\\", "°", "{", "<", "Angle", "1,200", "—"];
    let seed = 11;
    const random = () => (seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648) / 2_147_483_648;
    for (let round = 0; round < 8_000; round++) {
      const source = Array.from({ length: 1 + Math.floor(random() * 40) }, () => bits[Math.floor(random() * bits.length)]).join("");
      parseCard(source, { open: true });
      const card = parseCard(source);
      if (card) cardValues(card, new Map());
      cardsAsText(`\`\`\`card\n${source}\n\`\`\``);
    }
  }, 60_000);

  it("stays quick on hostile sizes", () => {
    const hostile = ["(".repeat(5900), "1,".repeat(2900), `a: ${"1 ".repeat(2900)}`, `A: ${"1,111".repeat(1100)}`, "[a](".repeat(1400), "*a".repeat(2900), `A: 1${" ".repeat(5900)}x`, `# ${"#".repeat(5800)}x`, "```".repeat(300_000), `\`\`\`${" ".repeat(400_000)}`, "```card\nA: 1\n".repeat(60_000)];
    for (const source of hostile) {
      const start = performance.now();
      parseCard(source);
      cardsAsText(source);
      expect(performance.now() - start, source.slice(0, 30)).toBeLessThan(1_000);
    }
  });
});
