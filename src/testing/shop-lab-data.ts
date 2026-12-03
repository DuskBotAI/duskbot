// One small pottery shop run by the test bots, in the app's real wire shapes, for the routines and files labs.
// Every name, time and figure here is invented sample data.
import type { MausColor } from "../../shared/wire";
import type { BotBodyId } from "../../shared/bot-body";
import type { DocumentMeta } from "../../shared/documents";
import type { ArtifactMeta } from "../../shared/artifacts";
import type { Routine, RoutineRun } from "../../shared/routines";

export interface LabBot { id: string; name: string; title: string; color: MausColor; body: BotBodyId }

export const BOTS: LabBot[] = [
  { id: "nova", name: "Nova", title: "Market researcher", color: "blue", body: "pip" },
  { id: "quill", name: "Quill", title: "Copywriter", color: "purple", body: "drip" },
  { id: "tally", name: "Tally", title: "Bookkeeper", color: "green", body: "loaf" },
  { id: "echo", name: "Echo", title: "Support inbox", color: "pink", body: "hearty" },
  { id: "rivet", name: "Rivet", title: "Shop engineer", color: "silver", body: "boxo" },
];
export const botOf = (id: string) => BOTS.find((bot) => bot.id === id)!;
export const ROOM = { id: "g_standup", name: "Shop standup" };

/** Monday 30 November 2026 at midnight, local; the labs' "now" is Wednesday 2 December 14:20. */
const MON = new Date(2026, 10, 30, 0, 0).getTime();
export const NOW = MON + 2 * 86_400_000 + 14 * 3_600_000 + 20 * 60_000;
const at = (day: number, hh: number, mm = 0) => MON + day * 86_400_000 + hh * 3_600_000 + mm * 60_000;
const ago = (hours: number) => NOW - hours * 3_600_000;

const base = { target: "bot" as const, durationMinutes: 20, createdAt: at(-30, 10), updatedAt: at(-2, 16) };
const strip = (...outcomes: Array<"ok" | "quiet" | "failed" | "missed">) =>
  outcomes.map((outcome, index) => ({ at: ago((outcomes.length - index) * 24), outcome }));

export const ROUTINES: Routine[] = [
  {
    ...base, id: "r_price", botId: "nova", name: "Monday price check", runOn: "cloud", enabled: true,
    prompt: "Check Glaze & Co and North Kiln for our six mugs and post a table of whose price moved.",
    schedule: { type: "daily", time: "09:00", weekdays: [1] },
    checks: ["probe"], probe: { kind: "price", url: "https://glazeandco.example/mugs" },
    strip: strip("ok", "ok", "quiet", "ok", "ok", "quiet", "ok"), weekRuns: { ok: 1, total: 1 },
    nextRunAt: at(7, 9),
  },
  {
    ...base, id: "r_watch", botId: "nova", name: "Competitor launches", runOn: "cloud", enabled: true,
    prompt: "Look for new mugs or sales on Glaze & Co's shop page and say what changed.",
    schedule: { type: "interval", everyMinutes: 360, anchorAt: at(0, 6) },
    checks: ["probe"], probe: { kind: "page", url: "https://glazeandco.example/new", selector: "main" },
    strip: strip("quiet", "quiet", "ok", "quiet", "quiet", "quiet", "quiet"), weekRuns: { ok: 9, total: 9 },
    nextRunAt: at(2, 18),
  },
  {
    ...base, id: "r_news", botId: "quill", name: "Thursday newsletter draft", runOn: "cloud", enabled: true,
    prompt: "Draft this week's newsletter: one story, one product, one subject line. Lead with any price we beat.",
    schedule: { type: "daily", time: "10:00", weekdays: [4] },
    chain: { readFrom: ["r_price", "r_watch"], handTo: { groupId: ROOM.id } },
    strip: strip("ok", "ok", "ok", "failed", "ok", "ok", "ok"), weekRuns: { ok: 0, total: 0 },
    nextRunAt: at(3, 10),
  },
  {
    ...base, id: "r_sweep", botId: "echo", name: "Inbox sweep", runOn: "cloud", enabled: true,
    prompt: "Sort new support emails by urgency and draft replies. Refund asks go first.",
    schedule: { type: "interval", everyMinutes: 120, anchorAt: at(0, 8), weekdays: [1, 2, 3, 4, 5], window: { start: "08:00", end: "20:00" } },
    checks: ["mail"], access: "read-and-draft",
    strip: strip("ok", "quiet", "ok", "ok", "quiet", "ok", "ok"), weekRuns: { ok: 11, total: 12 },
    nextRunAt: at(2, 16),
  },
  {
    ...base, id: "r_refund", botId: "tally", name: "Refund log", runOn: "cloud", enabled: true,
    prompt: "Add each refund Echo found to the refunds sheet and say this month's total.",
    schedule: { type: "interval", everyMinutes: 120, anchorAt: at(0, 8) },
    checks: ["runs"], chain: { after: ["r_sweep"] },
    strip: strip("quiet", "ok", "quiet", "quiet", "ok", "quiet", "ok"), weekRuns: { ok: 3, total: 3 },
    nextRunAt: null,
  },
  {
    ...base, id: "r_month", botId: "tally", name: "Month-end summary", runOn: "maus", enabled: true,
    prompt: "Summarise last month's sales, costs and profit in one table, refunds on their own line.",
    schedule: { type: "cron", expression: "0 17 1 * *", timeZone: "Europe/London" },
    chain: { readFrom: ["r_refund"], handTo: { botId: "quill" } },
    strip: strip("ok", "ok", "ok", "ok", "missed", "ok", "ok"), weekRuns: { ok: 1, total: 1 },
    nextRunAt: at(31, 17),
  },
  {
    ...base, id: "r_deps", botId: "rivet", name: "Nightly dependency check", runOn: "cloud", enabled: false,
    prompt: "Check the storefront's dependencies for security updates.",
    schedule: { type: "daily", time: "02:00", weekdays: [0, 1, 2, 3, 4, 5, 6] },
    strip: strip("ok", "quiet", "quiet", "failed", "failed", "failed", "missed"), failureStreak: 3,
    pausedFor: { by: "failures", error: "Couldn't reach the storefront's package list.", at: ago(30) },
    nextRunAt: null,
  },
];
export const routineOf = (id: string) => ROUTINES.find((routine) => routine.id === id)!;

/** The routine started by an outside event: Stripe's payout webhook, as the Webhooks list names it. */
export const WEBHOOK_TRIGGERS = [{ id: "wh_payout", botId: "tally", name: "Payment received", source: "Stripe", startsRoutine: "r_refund" }];

export const RUNS: RoutineRun[] = [
  { id: "run_1", routineId: "r_price", routineName: "Monday price check", botId: "nova", target: "bot", runOn: "cloud", manual: false, scheduledFor: at(0, 9), startedAt: at(0, 9), finishedAt: at(0, 9, 4), status: "completed", output: "Glaze & Co cut the speckled mug to $34. North Kiln held at $36. Ours is $38.", report: { state: "posted", threadId: "t_nova", messageId: "m1" }, cost: 0.06, createdAt: at(0, 9) },
  { id: "run_2", routineId: "r_sweep", routineName: "Inbox sweep", botId: "echo", target: "bot", runOn: "cloud", manual: false, scheduledFor: at(2, 14), startedAt: at(2, 14), finishedAt: at(2, 14, 3), status: "completed", output: "9 new emails. 2 refund asks (orders 4471, 4480), 3 shipping questions, drafts ready.", report: { state: "posted", threadId: "t_echo", messageId: "m2" }, cost: 0.04, createdAt: at(2, 14) },
  { id: "run_3", routineId: "r_refund", routineName: "Refund log", botId: "tally", target: "bot", runOn: "cloud", manual: false, scheduledFor: at(2, 14, 3), startedAt: at(2, 14, 4), status: "running", chainHops: 1, createdAt: at(2, 14, 3) },
  { id: "run_4", routineId: "r_deps", routineName: "Nightly dependency check", botId: "rivet", target: "bot", runOn: "cloud", manual: false, scheduledFor: at(1, 2), startedAt: at(1, 2), finishedAt: at(1, 2, 1), status: "failed", error: "Couldn't reach the storefront's package list.", createdAt: at(1, 2) },
];

export type FileSource =
  | { kind: "chat"; line: string; threadName: string }
  | { kind: "routine"; routineId: string }
  | { kind: "download"; site: string }
  | { kind: "upload"; who: string };

/** A file as the Files tab would list it: a document, an artifact, a chat attachment or a file in the bot's folder. */
export interface LabFile {
  id: string;
  botId: string;
  name: string;
  /** what it is to a person */
  kind: "document" | "sheet" | "page" | "image" | "pdf" | "export" | "app";
  bytes: number;
  at: number;
  from: FileSource;
  /** a sheet's first rows, a document's first lines or an image's tones, for the preview */
  grid?: string[][];
  lines?: string[];
  swatch?: [string, string];
  version?: number;
  rows?: number;
  columns?: number;
  shared?: "link" | "private";
}

export const FILES: LabFile[] = [
  { id: "f1", botId: "nova", name: "mug-prices-week-49.csv", kind: "sheet", bytes: 1_842, at: at(0, 9, 4), rows: 6, columns: 4, version: 7,
    from: { kind: "routine", routineId: "r_price" },
    grid: [["Mug", "Ours", "Glaze & Co", "North Kiln"], ["Speckled 12oz", "$38", "$34", "$36"], ["Moss glaze", "$42", "$44", "$41"], ["Tall latte", "$36", "$36", "$35"], ["Espresso pair", "$48", "$52", "$49"]] },
  { id: "f2", botId: "quill", name: "Newsletter, week 48", kind: "document", bytes: 3_906, at: at(-4, 10, 12), version: 3,
    from: { kind: "routine", routineId: "r_news" },
    lines: ["Subject: The moss glaze is back", "We fired forty more this week, and they went faster than the first batch.", "Also: the speckled mug, now $4 under the big shops."] },
  { id: "f3", botId: "tally", name: "November summary", kind: "sheet", bytes: 2_310, at: at(1, 17, 2), rows: 5, columns: 3, version: 1,
    from: { kind: "routine", routineId: "r_month" },
    grid: [["Line", "November", "October"], ["Sales", "$8,412", "$7,160"], ["Costs", "$3,975", "$3,688"], ["Refunds", "$214", "$96"], ["Profit", "$4,223", "$3,376"]] },
  { id: "f4", botId: "tally", name: "refunds-2026.csv", kind: "sheet", bytes: 968, at: at(2, 14, 6), rows: 11, columns: 4, version: 11,
    from: { kind: "routine", routineId: "r_refund" },
    grid: [["Date", "Order", "Amount", "Reason"], ["2 Dec", "4480", "$38", "Chipped rim"], ["2 Dec", "4471", "$42", "Wrong glaze"], ["27 Nov", "4402", "$36", "Never arrived"]] },
  { id: "f5", botId: "quill", name: "moss-glaze-hero.png", kind: "image", bytes: 1_204_331, at: at(1, 11, 40), swatch: ["#5d6b4a", "#c9c2b2"],
    from: { kind: "chat", line: "Make a hero picture of the moss glaze mug on linen", threadName: "Newsletter" } },
  { id: "f6", botId: "quill", name: "speckled-mug-square.png", kind: "image", bytes: 884_120, at: at(1, 11, 52), swatch: ["#d8d2c8", "#3b3732"],
    from: { kind: "chat", line: "Same, but the speckled one, square for Instagram", threadName: "Newsletter" } },
  { id: "f7", botId: "tally", name: "Stripe payout 28 Nov.pdf", kind: "pdf", bytes: 96_512, at: at(-2, 8, 15),
    from: { kind: "download", site: "dashboard.stripe.com" } },
  { id: "f8", botId: "echo", name: "Reply drafts, 2 Dec", kind: "document", bytes: 4_120, at: at(2, 14, 3), version: 1,
    from: { kind: "routine", routineId: "r_sweep" },
    lines: ["Order 4480: so sorry about the chip. A new mug ships Friday, no need to send it back.", "Order 4471: we sent moss instead of ash. Swap label attached."] },
  { id: "f9", botId: "echo", name: "return-label-4471.pdf", kind: "pdf", bytes: 41_877, at: at(2, 14, 5),
    from: { kind: "download", site: "shipstation.com" } },
  { id: "f10", botId: "nova", name: "Mug price tracker", kind: "app", bytes: 22_410, at: at(-6, 15, 30), version: 4, shared: "link",
    from: { kind: "chat", line: "Make me a page that charts our mug prices against theirs", threadName: "Pricing" } },
  { id: "f11", botId: "rivet", name: "storefront-audit.md", kind: "document", bytes: 6_802, at: at(-8, 2, 30), version: 2,
    from: { kind: "chat", line: "Audit the storefront's checkout and list what slows it down", threadName: "Storefront" },
    lines: ["Checkout loads 2.4 MB of scripts; 1.1 MB is the reviews widget.", "The shipping step makes 3 calls that could be one."] },
  { id: "f12", botId: "tally", name: "november-sales.csv", kind: "export", bytes: 18_904, at: at(1, 17, 5), rows: 212, columns: 6,
    from: { kind: "chat", line: "Export November's orders as a CSV for the accountant", threadName: "Books" } },
  { id: "f13", botId: "nova", name: "glaze-co-catalogue.pdf", kind: "pdf", bytes: 2_402_118, at: at(-9, 13, 10),
    from: { kind: "upload", who: "You" } },
  { id: "f14", botId: "quill", name: "Holiday gift guide", kind: "page", bytes: 12_660, at: at(2, 9, 30), version: 2,
    from: { kind: "chat", line: "Turn the gift guide into a simple web page", threadName: "Newsletter" },
    lines: ["Six mugs under $50", "For the coffee person, the tea person, and the one who only drinks water."] },
];

export const DOCUMENT_SHAPE: Pick<DocumentMeta, "kind" | "by" | "version"> = { kind: "markdown", by: "bot", version: 1 };
export type LabArtifact = Pick<ArtifactMeta, "title" | "kind" | "share">;

export const formatBytes = (bytes: number) =>
  bytes < 1024 ? `${bytes} B` : bytes < 1_048_576 ? `${Math.round(bytes / 1024)} KB` : `${(bytes / 1_048_576).toFixed(1)} MB`;

const WEEKDAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export function scheduleWords(routine: Routine): string {
  const schedule = routine.schedule;
  if (schedule.type === "daily") {
    const days = schedule.weekdays.length === 7 ? "Every day" : schedule.weekdays.length === 1 ? `Every ${WEEKDAY[schedule.weekdays[0]!]}` : schedule.weekdays.map((day) => WEEKDAY[day]).join(", ");
    return `${days} at ${schedule.time}`;
  }
  if (schedule.type === "interval") {
    const every = schedule.everyMinutes % 60 === 0 ? `Every ${schedule.everyMinutes / 60} hours` : `Every ${schedule.everyMinutes} min`;
    return schedule.window ? `${every}, ${schedule.window.start} to ${schedule.window.end}` : every;
  }
  if (schedule.type === "cron") return "1st of each month at 17:00";
  return "Once";
}

export function whenText(time: number): string {
  const days = Math.floor((NOW - time) / 86_400_000);
  const clock = new Date(time).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  if (days <= 0 && new Date(time).getDate() === new Date(NOW).getDate()) return `Today ${clock}`;
  if (days <= 1) return `Yesterday ${clock}`;
  return new Date(time).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
}
