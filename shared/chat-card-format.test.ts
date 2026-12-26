import { readFileSync, writeFileSync } from "node:fs";
import { expect, it } from "vitest";
import { cardBlocks, cardData, cardFence, cardLines, cardValues, formatQuantity, parseCard, type CardItem } from "./chat-card.ts";

const FILE = new URL("./fixtures/chat-card-format.json", import.meta.url);

/** What native apps are tested against (docs/chat-cards.md). `pnpm vitest run shared/chat-card-format.test.ts` with
 * DUSK_WRITE_CARDS=1 writes the results again after the format changes. */
const CASES: Record<string, { reply?: string; fence?: string; lines?: string; open?: boolean; move?: Record<string, number> }> = {
  calculator: { lines: "# Dinner bill\nBill: $20 to $200, $60\nTip: 0% to 30%, 18%\nPeople: 1 to 10, 2\nTotal = Bill * (1 + Tip / 100)\nEach = Total / People\n[Split it by 4]", move: { people: 4, tip: 20 } },
  "calculator with a curve": { lines: "# Ball range\nAngle: 0° to 90°, 45°\nRange = 20^2 * sin(2 * Angle) / 9.8 m", move: { angle: 30 } },
  "calculator with working steps": { lines: "Loan: $5,000 to $50,000, $20,000\nRate: 1% to 15%, 6%\nYears: 1 to 10, 5\nr = Rate / 1200\nn = Years * 12\nMonthly = Loan * r / (1 - (1 + r)^(-n))", move: { years: 3 } },
  stat: { lines: "# This week\nSteps: 59,100\nDaily average: 8,443" },
  "a percentage among other numbers": { lines: "Sales: $48,200\nOrders: 1,284\nReturns: 3.1%\nNew people: 412" },
  facts: { lines: "# Flight TP1234\nRoute: Lisbon to London\nTime: Tomorrow, 09:40\nGate: B12\nSeat: 14A\nStatus: On time\n[Check in]" },
  progress: { lines: "# Website move\nPages: 14/20\nTesting: 50%\nSpent: $400 of $1,000\nNeeds (50%): $2,100" },
  checklist: { lines: "# Beach\n- [x] Sunscreen\n- [ ] Towel\n✅ Hat" },
  "checklist by name": { fence: "card checklist", lines: "- Sunscreen\n- Towel" },
  plan: { lines: "# Friday\n9:00: Freeze the build\n10:30 - 11:30: Demo\nEvening: Dinner with Ana" },
  "plan from numbered lines": { lines: "# Pancakes\n1. Whisk the dry things\n2. Stir in the milk\n3. Fry until golden" },
  compare: { lines: "# iPhone 17 vs Pixel 10\n| | iPhone 17 | Pixel 10 |\n|---|---|---|\n| Camera | 48MP | 50MP |\n| Price | $799 | $799 |" },
  "compare from facts": { lines: "# iPhone 17 vs Pixel 10\nCamera: 48MP vs 50MP\nPrice: $799 vs $799" },
  chart: { lines: "# Rain\nRain: Mon 2 mm, Tue 8 mm, Wed 4 mm\nSales: 1,200, 3,400, 2,100" },
  "chart from a week of lines": { lines: "Mon: 8,200\nTue: 5,400\nWed: 10,300\nThu: 7,600\nTotal: 31,500" },
  forecast: { lines: "# Lisbon\nMon: 14°C to 22°C, Sunny\nTue: 21°C, Cloudy\nWed: Rain, 18° / 12°" },
  score: { lines: "Arsenal 2 - 1 Chelsea\nScorers: Saka, Havertz" },
  choices: { lines: "# How many are you?\n[Two] [Three] [Four]" },
  "a slider nothing uses": { lines: "Monthly: $50 to $1,000, $200\nWater: 0 to 8, 5\nSaved: ~$13,600" },
  "a slider while still being written": { lines: "# Savings\nMonthly: $50 to $1,000, $200", open: true },
  "a sum it cannot reckon": { lines: "People: 4\nTotal = Bill * rate" },
  "right to left": { lines: "# وجبات اليوم\nالفطور: بيض وتوست\nالغداء: دجاج مشوي\nالسعرات: 1,500" },
  "loose spelling": { lines: "> **Gate:** B12\r\n* **Seat**: 14A\r\n\r\n---\r\n[ x ] Pack\r\nSee you there!" },
  "a wrong template name": { fence: "card fancy", lines: "Gate: B12\nSeat: 14A" },
  "a title on the fence's line": { fence: "card Trip to Kyoto", lines: "Days: 3" },
  "not a card: prose": { lines: "Just words here." },
  "not a card: code": { lines: "{\n  \"a\": 1\n}" },
  "a reply": { reply: "Here you go:\n\n```card\nGate: B12\n```\n\nAnything else?\n\n[Check in] [Not yet]" },
  "a reply cut before its closing fence": { reply: "Here:\n```Card\nGate: B12" },
  "a reply with real code": { reply: "```js\nGate: 1\n```" },
};

function results() {
  return Object.entries(CASES).map(([name, { reply, fence = "card", lines = "", open, move }]) => {
    if (reply !== undefined) return { name, reply, blocks: cardBlocks(reply).map(({ kind, text, body }) => (kind === "card" ? { kind, lines: body } : { kind, text })) };
    const [lang, ...info] = fence.split(" ");
    const [block] = cardBlocks(`\`\`\`${fence}${open ? " open" : ""}\n${lines}\n\`\`\``);
    const card = parseCard(block!.body!, block);
    if (!card) return { name, fence, lines, card: null };
    const values = cardValues(card, new Map(Object.entries(move ?? {})));
    const moved = Object.fromEntries(card.items.flatMap((item: CardItem) => (item.kind === "result" ? [[item.key, formatQuantity(values.get(item.key) ?? NaN, item.prefix, item.formula.unit)]] : [])));
    return { name, fence, ...(cardFence(lang!, info.join(" ")).template ? { asked: cardFence(lang!, info.join(" ")).template } : {}), ...(open ? { open } : {}), lines, card: cardData(card), plain: cardLines(card), ...(move ? { move, moved } : {}) };
  });
}

it("reads every line of the format as the shared fixtures say", () => {
  const now = JSON.parse(JSON.stringify(results()));
  if (process.env.DUSK_WRITE_CARDS) writeFileSync(FILE, `${JSON.stringify(now, null, 1)}\n`);
  expect(now).toEqual(JSON.parse(readFileSync(FILE, "utf8")));
});

it("draws each template from its own lines", () => {
  const drawn = Object.fromEntries(results().flatMap((one) => ("card" in one && one.card ? [[one.name, one.card.template]] : [])));
  for (const template of ["calculator", "stat", "facts", "progress", "checklist", "plan", "compare", "chart", "choices"]) expect(drawn[template]).toBe(template);
  expect([drawn.forecast, drawn.score]).toEqual(["summary", "summary"]);
});
