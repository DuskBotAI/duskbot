// Advanced mode's transcripts: tool-heavy turns as a Claude bot records them (input as the engine's JSON, output as the
// tool returned it), so the gallery draws commands, edits, searches, browser steps, a failure, a long run and a live turn.
import type { Message } from "../../../src/state/store";
import type { RuntimeEvent } from "../../../shared/runtime-events";

let n = 0;
const nid = (prefix: string) => `${prefix}-adv-${++n}`;
const json = (value: unknown) => JSON.stringify(value, null, 2);

type Tool = NonNullable<Message["tool"]>;
interface Clock { at: number }
const user = (clock: Clock, text: string): Message => ({ id: nid("u"), role: "user", kind: "text", text, at: (clock.at += 4_000) });
const say = (clock: Clock, text: string, turnId: string, terminal = false): Message => ({ id: nid("b"), role: "bot", kind: "text", text, at: (clock.at += 2_000), turnId, ...(terminal ? { turnTerminal: true } : {}) });
const call = (clock: Clock, turnId: string, tool: Tool): Message => ({ id: nid("activity"), role: "bot", kind: "activity", at: (clock.at += (tool.ms ?? 800) + 400), turnId, tool });

const GREP_OUT = "Found 3 files\nsrc/components/NowCard.tsx\nsrc/components/ChatView.tsx\nsrc/lib/working-time.ts";
const READ_OUT = Array.from({ length: 24 }, (_, i) => `${String(i + 1).padStart(6)}→${[
  "export function formatElapsed(ms: number): string {",
  "  const total = Math.max(0, Math.floor(ms / 1000));",
  "  if (total < 60) return `${total}s`;",
  "  const minutes = Math.floor(total / 60);",
  "  const seconds = total % 60;",
  "  return `${minutes}m ${String(seconds).padStart(2, \"0\")}s`;",
  "}",
  "",
][i % 8]}`).join("\n");
const TEST_FAIL = [
  " RUN  v3.2.4 /Users/ada/code/clock",
  "",
  " ❯ src/lib/working-time.test.ts (6 tests | 1 failed) 41ms",
  "   ✓ formats seconds",
  "   ✓ formats minutes",
  "   × rounds an hour and a half to 1h 30m",
  "     → expected '90m 00s' to be '1h 30m'",
  "",
  " Test Files  1 failed (1)",
  "      Tests  1 failed | 5 passed (6)",
  "   Duration  612ms",
].join("\n");
const TEST_PASS = [" RUN  v3.2.4 /Users/ada/code/clock", "", " ✓ src/lib/working-time.test.ts (6 tests) 38ms", "", " Test Files  1 passed (1)", "      Tests  6 passed (6)", "   Duration  540ms"].join("\n");
const BEFORE = [
  "  const minutes = Math.floor(total / 60);",
  "  const seconds = total % 60;",
  "  return `${minutes}m ${String(seconds).padStart(2, \"0\")}s`;",
].join("\n");
const AFTER = [
  "  const minutes = Math.floor(total / 60);",
  "  const seconds = total % 60;",
  "  if (minutes >= 60) return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;",
  "  return `${minutes}m ${String(seconds).padStart(2, \"0\")}s`;",
].join("\n");
const SUMMARY = [
  "Ada is building a small clock app in ~/code/clock (Vite, React, Vitest).",
  "Done so far: the timer screen and its start and pause buttons; the elapsed label uses formatElapsed in src/lib/working-time.ts.",
  "Open: the elapsed label should read hours past 60 minutes, and the settings page still needs a 24-hour toggle.",
  "Ada prefers small commits and wants tests run before every commit.",
].join("\n");

function codeRun(): Message[] {
  const clock = { at: Date.UTC(2026, 10, 14, 9, 0, 0) };
  const turn = nid("turn");
  return [
    { id: nid("compaction"), role: "bot", kind: "compaction", at: (clock.at += 1_000), compaction: { by: "harness", summary: SUMMARY, firstKeptId: "", foldedThroughId: "", tokensBefore: 148_200 } },
    user(clock, "The elapsed label still says 90m 00s after an hour and a half. Can you fix it and run the tests?"),
    say(clock, "On it. Looking at how the label is formatted first.", turn),
    call(clock, turn, { name: "Grep", ok: true, ms: 310, input: json({ pattern: "formatElapsed", path: "src", output_mode: "files_with_matches" }), output: GREP_OUT }),
    call(clock, turn, { name: "Read", ok: true, ms: 120, input: json({ file_path: "/Users/ada/code/clock/src/lib/working-time.ts" }), output: READ_OUT }),
    call(clock, turn, { name: "Read", ok: true, ms: 140, input: json({ file_path: "/Users/ada/code/clock/src/components/NowCard.tsx", offset: 1, limit: 60 }), output: READ_OUT }),
    call(clock, turn, { name: "Glob", ok: true, ms: 90, input: json({ pattern: "src/**/*.test.ts" }), output: "src/lib/working-time.test.ts\nsrc/components/NowCard.test.ts\nsrc/state/timer.test.ts" }),
    call(clock, turn, { name: "Bash", ok: false, ms: 4_230, input: json({ command: "pnpm vitest run src/lib/working-time.test.ts", description: "Run the elapsed time tests" }), output: TEST_FAIL }),
    say(clock, "One test fails the way you saw. Adding an hours branch.", turn),
    call(clock, turn, { name: "Edit", ok: true, ms: 60, input: json({ file_path: "/Users/ada/code/clock/src/lib/working-time.ts", old_string: BEFORE, new_string: AFTER }), output: "The file /Users/ada/code/clock/src/lib/working-time.ts has been updated." }),
    call(clock, turn, { name: "Bash", ok: true, ms: 3_870, input: json({ command: "pnpm vitest run src/lib/working-time.test.ts", description: "Run the elapsed time tests again" }), output: TEST_PASS }),
    call(clock, turn, { name: "Bash", ok: true, ms: 640, input: json({ command: "git add src/lib/working-time.ts && git commit -m \"elapsed label reads hours past 60 minutes\"", description: "Commit the fix" }), output: "[main 4f2a91c] elapsed label reads hours past 60 minutes\n 1 file changed, 1 insertion(+)" }),
    say(clock, "Fixed. Past an hour the label now reads 1h 30m, all 6 tests pass, and it's committed as 4f2a91c.", turn, true),
    { id: nid("digest"), role: "bot", kind: "digest", at: clock.at + 500, text: "Worked for 18s",
      digest: { turnId: turn, botId: "gallery", threadId: "gallery", at: clock.at + 500, durationMs: 18_000, tools: [{ name: "Bash", count: 3 }], toolCalls: 8, memory: [], reply: "Fixed.", hookCoverage: "none" } as unknown as NonNullable<Message["digest"]> },
  ];
}

function browserRun(): Message[] {
  const clock = { at: Date.UTC(2026, 10, 14, 11, 0, 0) };
  const turn = nid("turn");
  return [
    user(clock, "Find a standing desk under $400 with good reviews and add the best one to my cart."),
    call(clock, turn, { name: "WebSearch", ok: true, ms: 2_100, input: json({ query: "best standing desk under $400 2026 review" }), output: "1. The best standing desks of 2026 - Wirecutter\nhttps://www.nytimes.com/wirecutter/reviews/best-standing-desks/\n2. Uplift V3 review - Tom's Guide\nhttps://www.tomsguide.com/uplift-v3\n3. Flexispot E7 review: a lot of desk for the money\nhttps://www.theverge.com/flexispot-e7" }),
    call(clock, turn, { name: "WebFetch", ok: true, ms: 1_800, input: json({ url: "https://www.theverge.com/flexispot-e7", prompt: "Price, stability, warranty" }), output: "The Flexispot E7 sells for $369. Dual motors, 355 lb capacity, stable at standing height, 15 year frame warranty." }),
    call(clock, turn, { name: "mcp__dusk-browser__agent_browser_open", ok: true, ms: 1_350, input: json({ url: "https://www.flexispot.com/e7-standing-desk" }), output: "Opened https://www.flexispot.com/e7-standing-desk (title: E7 Standing Desk | Flexispot)" }),
    call(clock, turn, { name: "mcp__dusk-browser__agent_browser_click", ok: false, ms: 5_000, input: json({ element: "48 x 24 in size option", ref: "e41" }), output: "Element e41 is covered by a cookie banner." }),
    call(clock, turn, { name: "mcp__dusk-browser__agent_browser_click", ok: true, ms: 420, input: json({ element: "Decline optional cookies", ref: "e12" }), output: "Clicked" }),
    call(clock, turn, { name: "mcp__dusk-browser__agent_browser_click", ok: true, ms: 380, input: json({ element: "48 x 24 in size option", ref: "e41" }), output: "Clicked" }),
    call(clock, turn, { name: "mcp__dusk-browser__agent_browser_fill", ok: true, ms: 300, input: json({ element: "ZIP code", text: "94110" }), output: "Filled" }),
    call(clock, turn, { name: "mcp__dusk-browser__agent_browser_screenshot", ok: true, ms: 650, input: json({}), output: "[screenshot 1280×800]" }),
    call(clock, turn, { name: "mcp__dusk-browser__agent_browser_click", ok: true, ms: 510, input: json({ element: "Add to cart" }), output: "Clicked. Cart: 1 item, $369.00" }),
    say(clock, "Added the Flexispot E7 (48 x 24 in, $369) to your cart. It has dual motors and a 15 year frame warranty. Delivery to 94110 is estimated for Dec 4. I stopped before checkout.", turn, true),
  ];
}

const LONG_STEPS: Array<[string, Record<string, unknown>, string, number]> = [
  ["Bash", { command: "git status --short", description: "Check the working tree" }, " M src/app.tsx\n?? notes.md", 240],
  ["Read", { file_path: "/Users/ada/code/shop/package.json" }, "{ \"name\": \"shop\", \"scripts\": { \"build\": \"vite build\" } }", 90],
  ["Grep", { pattern: "TODO\\(perf\\)", path: "src" }, "Found 4 files\nsrc/cart.ts\nsrc/catalog.ts\nsrc/search.ts\nsrc/app.tsx", 280],
  ["Read", { file_path: "/Users/ada/code/shop/src/cart.ts" }, READ_OUT, 110],
  ["Read", { file_path: "/Users/ada/code/shop/src/catalog.ts" }, READ_OUT, 100],
  ["Read", { file_path: "/Users/ada/code/shop/src/search.ts" }, READ_OUT, 120],
  ["LS", { path: "/Users/ada/code/shop/src/components" }, "Cart.tsx\nCatalog.tsx\nSearchBox.tsx\nProductCard.tsx", 40],
  ["Edit", { file_path: "/Users/ada/code/shop/src/cart.ts", old_string: "items.forEach((item) => total += item.price * item.qty);", new_string: "const total = items.reduce((sum, item) => sum + item.price * item.qty, 0);" }, "updated", 50],
  ["Edit", { file_path: "/Users/ada/code/shop/src/search.ts", old_string: "const results = all.filter(match);\nreturn results.slice(0, 20);", new_string: "return all.filter(match).slice(0, 20);" }, "updated", 40],
  ["Write", { file_path: "/Users/ada/code/shop/src/debounce.ts", content: "export function debounce<T extends unknown[]>(run: (...args: T) => void, ms: number) {\n  let timer: ReturnType<typeof setTimeout> | undefined;\n  return (...args: T) => {\n    clearTimeout(timer);\n    timer = setTimeout(() => run(...args), ms);\n  };\n}" }, "created", 30],
  ["Bash", { command: "pnpm tsc --noEmit", description: "Typecheck" }, "", 6_400],
  ["Bash", { command: "pnpm vitest run", description: "Run the whole test suite" }, " Test Files  14 passed (14)\n      Tests  128 passed (128)\n   Duration  9.31s", 11_200],
  ["Bash", { command: "pnpm build", description: "Build for production" }, "vite v6.1.0 building for production...\n✓ 412 modules transformed.\ndist/index.html  0.46 kB\ndist/assets/index-4f2a.js  182.10 kB │ gzip: 58.33 kB\n✓ built in 3.12s", 4_100],
];

const MODULES = ["cart", "catalog", "search", "checkout", "account", "orders", "wishlist", "reviews", "shipping"];
const SWEEP: Array<[string, Record<string, unknown>, string, number]> = MODULES.flatMap((name): Array<[string, Record<string, unknown>, string, number]> => [
  ["Read", { file_path: `/Users/ada/code/shop/src/${name}.ts` }, READ_OUT, 90 + name.length * 7],
  ["Edit", { file_path: `/Users/ada/code/shop/src/${name}.ts`, old_string: "export function load() {\n  return fetch(url).then((r) => r.json());\n}", new_string: "export async function load() {\n  const response = await fetch(url, { cache: \"force-cache\" });\n  return response.json();\n}" }, "updated", 40],
]);

function longRun(): Message[] {
  const clock = { at: Date.UTC(2026, 10, 14, 14, 0, 0) };
  const turn = nid("turn");
  const rows: Message[] = [user(clock, "Clear the perf TODOs in the shop, cache every loader, then typecheck, test and build.")];
  for (const [name, input, output, ms] of [...LONG_STEPS.slice(0, 7), ...SWEEP, ...LONG_STEPS.slice(7)]) rows.push(call(clock, turn, { name, ok: true, ms, input: json(input), output }));
  rows.push(call(clock, turn, { name: "mcp__agents__memory_update", ok: true, ms: 120, input: json({ fact: "Ada wants every loader cached with force-cache" }), output: "saved" }));
  rows.push(call(clock, turn, { name: "Bash", ok: true, ms: 2_300, input: json({ command: "pnpm lint --fix && pnpm prettier --write src", description: "Run the linter with automatic fixes on every changed module and then format the whole source tree so the diff stays readable" }), output: "✓ 0 problems" }));
  rows.push(say(clock, "All four perf TODOs are done: the cart total is one reduce, search no longer copies its results, and typing in the search box is debounced. Typecheck, 128 tests and the build pass.", turn, true));
  return rows;
}

/** A turn still running, stamped against the real clock so its "Working for" counts from a believable start. */
function liveRun(): Message[] {
  const start = Date.now() - 47_000;
  const clock = { at: start };
  const turn = "turn-adv-live";
  const rows: Message[] = [user(clock, "Update the dependencies and make sure nothing breaks.")];
  rows.push(say(clock, "Updating them one group at a time.", turn));
  rows.push(call(clock, turn, { name: "Bash", ok: true, ms: 1_900, input: json({ command: "pnpm outdated --format json", description: "List outdated packages" }), output: "{ \"vite\": { \"current\": \"6.1.0\", \"latest\": \"6.3.2\" }, \"react\": { \"current\": \"19.1.0\", \"latest\": \"19.2.1\" } }" }));
  rows.push(call(clock, turn, { name: "Read", ok: true, ms: 80, input: json({ file_path: "/Users/ada/code/shop/package.json" }), output: "{ \"name\": \"shop\" }" }));
  rows.push(call(clock, turn, { name: "Read", ok: true, ms: 70, input: json({ file_path: "/Users/ada/code/shop/vite.config.ts" }), output: "export default {}" }));
  rows.push(call(clock, turn, { name: "Bash", ok: true, ms: 8_300, input: json({ command: "pnpm up vite@6.3.2 react@19.2.1 react-dom@19.2.1", description: "Update vite and react" }), output: "Packages: +3 -3\nProgress: resolved 412, reused 409, downloaded 3, added 3, done" }));
  rows.push({ ...call(clock, turn, { name: "Bash", input: json({ command: "pnpm vitest run", description: "Run the whole test suite" }) }), at: Date.now() - 6_000 });
  return rows;
}

/** A whole turn played in as it happened, for watching the motion: each step lands running, finishes, and the turn
 * folds once the reply comes. Stamped against the real clock. */
function streamRun(): Message[] {
  const clock = { at: Date.now() - 2_000 };
  const turn = "turn-adv-live";
  const step = (tool: Tool): Message => ({ ...call(clock, turn, tool), at: (clock.at += 300) });
  return [
    user(clock, "The elapsed label still says 90m 00s after an hour and a half. Can you fix it and run the tests?"),
    say(clock, "On it. Looking at how the label is formatted first.", turn),
    step({ name: "Grep", ok: true, ms: 310, input: json({ pattern: "formatElapsed", path: "src" }), output: GREP_OUT }),
    step({ name: "Read", ok: true, ms: 120, input: json({ file_path: "/Users/ada/code/clock/src/lib/working-time.ts" }), output: READ_OUT }),
    step({ name: "Bash", ok: false, ms: 4_230, input: json({ command: "pnpm vitest run src/lib/working-time.test.ts", description: "Run the elapsed time tests" }), output: TEST_FAIL }),
    say(clock, "One test fails the way you saw. Adding an hours branch.", turn),
    step({ name: "Edit", ok: true, ms: 60, input: json({ file_path: "/Users/ada/code/clock/src/lib/working-time.ts", old_string: BEFORE, new_string: AFTER }), output: "updated" }),
    step({ name: "Bash", ok: true, ms: 3_870, input: json({ command: "pnpm vitest run src/lib/working-time.test.ts", description: "Run the elapsed time tests again" }), output: TEST_PASS }),
    say(clock, "Fixed. Past an hour the label now reads 1h 30m and all 6 tests pass.", turn, true),
  ];
}

export function liveEvents(threadId: string): RuntimeEvent[] {
  const base = { threadId, turnId: "turn-adv-live", at: Date.now(), driver: "claude" } as const;
  return [
    { ...base, eventId: "adv-1", type: "turn.progress", activity: "command", tool: "set_status", label: "Checking the update didn't break tests" },
    { ...base, eventId: "adv-2", type: "turn.progress", activity: "command", target: "pnpm vitest run", tail: [" ✓ src/cart.test.ts (12 tests) 31ms", " ✓ src/catalog.test.ts (40 tests) 88ms", " ❯ src/search.test.ts (24 tests)"] },
    { ...base, eventId: "adv-3", type: "thread.token-usage.updated", input: 84_000, output: 2_400, contextTokens: 84_300, contextWindow: 200_000 },
  ] as unknown as RuntimeEvent[];
}

export interface AdvancedScenario { id: string; title: string; messages: () => Message[]; busy?: boolean; live?: true; stream?: true }

export const ADVANCED_SCENARIOS: AdvancedScenario[] = [
  { id: "advanced-code", title: "Advanced mode: a context summary, then search, read, a failed test, an edit and a passing rerun", messages: codeRun },
  { id: "advanced-browser", title: "Advanced mode: web search, a page and browser steps, one of them failed", messages: browserRun },
  { id: "advanced-long", title: "Advanced mode: a long run of 33 steps with edits, a new file, a memory note and a long purpose", messages: longRun },
  { id: "advanced-live", title: "Advanced mode: a turn still running, its test suite live", messages: liveRun, busy: true, live: true },
  { id: "advanced-stream", title: "Advanced mode: a turn played in step by step, each landing running, folding at the reply", messages: streamRun, live: true, stream: true },
];
