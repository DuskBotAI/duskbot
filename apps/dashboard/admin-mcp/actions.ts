import type { AdminClient } from "./client.ts";
import { ToolError } from "./client.ts";

type Args = Record<string, unknown>;
export interface Plan {
  method: "POST" | "PUT" | "PATCH" | "DELETE"; path: string; body: Record<string, unknown>;
  /** what would change, in the order it matters */
  effects: string[];
  /** what it changes, in words, for the person asked */
  subject?: string;
  /** what it changes, as it is now: a confirm code only holds while this stays the same */
  state?: unknown;
  /** cents charged now */
  charge?: number | null;
  /** the part of the answer worth reading back */
  keep?: (answer: Record<string, unknown>) => unknown;
}
export interface Action {
  about: string; takes: readonly string[]; needs?: readonly string[];
  /** asks twice, and the second time a person too: it deletes, moves money, reaches a person or can't be taken back */
  twice?: boolean | ((args: Args) => boolean);
  /** the routes it calls, for the coverage test */
  routes: readonly string[];
  plan(args: Args, client: AdminClient): Promise<Plan> | Plan;
}
export interface ActionTool { name: string; title: string; about: string; properties: Record<string, Record<string, unknown>>; actions: Record<string, Action> }

interface CloudRow { id: string; name: string; accountId: string; owner: string | null; status: string; suspended: boolean; ended: boolean; destroyAt: number | null; updateTo: string | null; reopenedUntil: number | null; egress: { bytes: number; state: string } | null; actions: Record<string, boolean> }
interface Subscription { id: string; plan: string | null; interval: string; status: string; totalCents: number; periodEnd: number | null; openEnded: boolean; cancelAtPeriodEnd: boolean; comp: boolean; dodo: boolean; mode: string; createdAt: number; cloudId: string | null; leftover: boolean }
interface UserDetail { account: { id: string; email: string; admin?: { owner: boolean; role: string | null }; trialScore?: TrialScore | null }; subscriptions: Subscription[]; billing: { grants: boolean; provider: string; mode: string } }
interface TrialScore { done: string; since: number | null; signup: { score: number; line: number; facts: Array<{ points: number; words: string }> }; use: { score: number; line: number; facts: Array<{ points: number; words: string }> } | null }

const day = (at: number | null) => at === null ? "no date" : new Date(at).toISOString().slice(0, 10);
const dollars = (cents: number) => `$${(cents / 100).toFixed(2)}`;
export function timeOf(value: unknown, what: string): number {
  const at = typeof value === "number" ? value : typeof value === "string" && /^\d{11,}$/.test(value) ? Number(value) : typeof value === "string" ? Date.parse(value) : NaN;
  if (!Number.isSafeInteger(at)) throw new ToolError(`${what} must be a date like 2027-01-31 or a time in ms.`);
  return at;
}
const idOf = (value: unknown, pattern: RegExp, what: string) => { if (typeof value !== "string" || !pattern.test(value)) throw new ToolError(`${what} is not a valid id.`); return value; };
/** a longer silence can hide an outage */
const SHORT_MUTE_HOURS = 24;
const ACCOUNT = /^[A-Za-z0-9_-]{1,80}$/, CLOUD = /^c[0-9a-f]{24}$/;

const CLOUD_EFFECTS: Record<string, (row: CloudRow, args: Args) => string[]> = {
  pause: () => ["The machine powers off. The owner's bots stop answering until it is resumed."],
  resume: () => ["The machine starts and its bots come back within a few minutes."],
  unblock: () => ["It goes back to asleep. Nothing starts until its owner, a message or you wake it."],
  "retry-setup": () => ["Its next setup attempt runs on the next pass, from the step that failed."],
  block: () => ["The machine stops and the owner can't start it: no wake, routine or setup until it is unblocked.", "Its data stays. A paying customer's plan and payments don't change; a free trial's plan is cancelled at the payment provider, so it is never charged.", "If it is a free trial blocked by mistake, the provider can't take that back: unblocked, it runs to the day its trial would have ended and then stops without a charge. The `trial` tool's allow then keeps the rules off the account, but gives back no time lost to a block; to go on after that they start the plan at a new checkout.", "The owner is told to write to us."],
  delete: (_, args) => [...(args.allow_admin_owned === true ? ["The guard for clouds of an admin account is being skipped: this may be your own."] : []), "This skips the retention wait and the owner's undo window.", "A final backup is taken, then the machine and its disk are deleted. It can't be undone.", "The owner is emailed that it was deleted."],
  "end-trial": () => ["This is the home update's trial, not a customer's free trial.", "The update on trial is kept now, so the next release can install at the next quiet moment."],
  "update-now": row => [`Home release ${row.updateTo ?? "pending"} installs on the next pass, even while its owner is on it. The home restarts.`],
  reopen: (row, args) => [`Its plan ended. It runs again for ${Number(args.days ?? 3)} days at no charge, which we pay for.`, "Then it ends again on its own: a final backup, and its data kept for the usual days.", ...(row.reopenedUntil ? [`It is already open until ${day(row.reopenedUntil)}.`] : [])],
  "egress-allow": (row, args) => [`Its upload pause comes ${Number(args.gb ?? 10)} GB later this month, which we pay for. This can't be taken back; it resets on the 1st.`, `It has used ${((row.egress?.bytes ?? 0) / 1e9).toFixed(1)} GB and is ${row.egress?.state ?? "ok"}.`],
};
/** the start of what an id stands for, so a person knows what they agree to; the question still names the id when it can't be read */
async function named(id: string, read: () => Promise<string | null | undefined>): Promise<string> {
  const words = (await read().catch(() => null))?.replace(/\s+/g, " ").trim();
  return words ? `${id}: "${words.length > 90 ? `${words.slice(0, 90)}…` : words}"` : id;
}
const actionKey = (action: string) => action.replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase());

function cloudAction(action: string, about: string, twice: boolean, takes: readonly string[] = []): Action {
  return { about, twice, takes: ["id", ...takes], needs: ["id"], routes: [`POST /clouds/:id/${action}`, "GET /clouds"],
    async plan(args, client) {
      const id = idOf(args.id, CLOUD, "id");
      const { clouds } = await client.json<{ clouds: CloudRow[] }>("/clouds", { query: { status: "all", fresh: Date.now() }, switches: { tests: true } });
      const row = clouds.find(item => item.id === id);
      if (!row) throw new ToolError(`There is no cloud ${id}.`);
      if (!row.actions[actionKey(action)]) throw new ToolError(`This cloud can't ${action.replace("-", " ")} in its current state: it is ${row.suspended ? "suspended" : row.status}${action === "delete" && !row.ended ? ", and only an ended managed cloud can be deleted" : ""}.`);
      return { method: "POST", path: `/clouds/${id}/${action}`, subject: `cloud ${id}, ${row.status}, owned by ${row.owner ?? "a deleted account"}, named "${row.name}"`, effects: CLOUD_EFFECTS[action]!(row, args),
        body: { confirm: id, ...(action === "reopen" ? { days: args.days ?? 3 } : action === "egress-allow" ? { gb: args.gb ?? 10 } : action === "delete" ? { reason: "admin_mcp", ...(args.allow_admin_owned === true ? { allowAdminOwned: true } : {}) } : {}) },
        state: { id: row.id, name: row.name, owner: row.owner, account: row.accountId, status: row.status, suspended: row.suspended, ended: row.ended, destroyAt: row.destroyAt, updateTo: row.updateTo, reopenedUntil: row.reopenedUntil },
        keep: ({ cloud, ...rest }) => { const now = cloud as CloudRow; return { ...rest, cloud: { id: now.id, name: now.name, status: now.status, suspended: now.suspended, ended: now.ended, destroyAt: now.destroyAt, actions: now.actions } }; } };
    } };
}

async function person(args: Args, client: AdminClient) {
  const id = idOf(args.id, ACCOUNT, "id"), detail = await client.json<UserDetail>(`/users/${id}`);
  const live = detail.subscriptions.filter(sub => ["active", "payment_problem", "cancelled"].includes(sub.status) && (args.subscription === undefined || sub.id === args.subscription)).sort((a, b) => b.createdAt - a.createdAt)[0] ?? null;
  return { id, detail, live };
}
const planState = (detail: UserDetail, live: Subscription | null) => ({ account: detail.account.id, email: detail.account.email, billing: detail.billing.provider, money: detail.billing.mode,
  subscription: live && { id: live.id, plan: live.plan, interval: live.interval, status: live.status, cents: live.totalCents, periodEnd: live.openEnded ? "open-ended" : day(live.periodEnd), cancelling: live.cancelAtPeriodEnd, comp: live.comp } });

function planAction(action: string, about: string, takes: readonly string[], needs: readonly string[], build: (args: Args, live: Subscription | null, detail: UserDetail) => { body: Record<string, unknown>; effects: string[]; preview?: boolean }): Action {
  const previews = ["change", "interval", "set_end"].includes(action);
  return { about, twice: true, takes: ["id", ...takes], needs: ["id", ...needs], routes: ["POST /users/:id/plan", "GET /users/:id", ...(previews ? ["POST /users/:id/plan/preview"] : [])],
    async plan(args, client) {
      const { id, detail, live } = await person(args, client);
      if (action !== "grant" && !live) throw new ToolError("This person has no live plan.");
      const made = build(args, live, detail), body = { action, ...(live ? { subscription: live.id } : {}), ...made.body };
      const shown = made.preview ? await client.json<{ before: string; after: string; chargeNowCents: number | null; effects: string[] }>(`/users/${id}/plan/preview`, { method: "POST", body }) : null;
      const charge = shown?.chargeNowCents ?? null;
      return { method: "POST", path: `/users/${id}/plan`, body: { ...body, ...(charge !== null && action !== "set_end" ? { maxChargeCents: charge } : {}) }, charge, subject: `${detail.account.email} (${id})${live ? `, on ${live.plan ?? "a plan"}` : ""}`,
        state: { ...planState(detail, live), ...(shown ? { before: shown.before, after: shown.after } : {}) },
        effects: shown ? [`From: ${shown.before}`, `To: ${shown.after}`, `Charged now: ${dollars(shown.chargeNowCents ?? 0)}`, ...shown.effects, ...made.effects] : made.effects,
        keep: answer => { const next = answer as unknown as UserDetail; return { account: { id: next.account.id, email: next.account.email }, subscriptions: next.subscriptions }; } };
    } };
}

const reportIds = (args: Args) => {
  const ids = args.ids;
  if (!Array.isArray(ids) || !ids.length || ids.length > 200) throw new ToolError("ids must list 1 to 200 reports.");
  return [...new Set(ids.map(id => idOf(id, /^[A-Za-z0-9_-]{1,64}$/, "A report id")))];
};
const text = (description: string) => ({ type: "string", description });
const whole = (description: string, minimum: number, maximum: number) => ({ type: "integer", minimum, maximum, description });

/** every change the admin panel can make, by area; tools whose changes all undo cleanly are apart from the ones that ask twice */
export const ACTION_TOOLS: readonly ActionTool[] = [
  { name: "cloud_power", title: "Cloud power", about: "Changes to one cloud that bring it back. Runs at once.", properties: { id: text("the cloud's id") }, actions: {
    resume: cloudAction("resume", "start it", false), unblock: cloudAction("unblock", "lift a block", false), retry_setup: cloudAction("retry-setup", "try a failed setup again now", false),
  } },
  { name: "cloud_change", title: "Cloud change", about: "Changes to one cloud that stop it, delete, cost money or can't be undone.", properties: { id: text("the cloud's id"), days: whole("reopen: how long, default 3", 1, 14), gb: whole("egress_allow: how much, default 10", 1, 100),
    allow_admin_owned: { type: "boolean", description: "delete: also when it belongs to an admin account" } }, actions: {
    pause: cloudAction("pause", "power it off", true), delete: cloudAction("delete", "delete an ended cloud and its disk now", true, ["allow_admin_owned"]), block: cloudAction("block", "stop it for abuse", true), reopen: cloudAction("reopen", "run an ended cloud a few days free", true, ["days"]),
    end_trial: cloudAction("end-trial", "keep the home update on trial now (not a customer's free trial)", true), update_now: cloudAction("update-now", "install the pending home release now", true), egress_allow: cloudAction("egress-allow", "allow more upload this month", true, ["gb"]),
  } },
  { name: "plan_change", title: "Plan change", about: "Changes to one person's plan. Every one can move money or be told to them. To end a customer's free trial, use cancel with when \"now\". Refunds are made at the payment provider; the panel has none.",
    properties: { id: text("the account's id (acct_…)"), subscription: text("which one, default their live plan"), plan: { enum: ["starter", "pro", "team", "free"] }, interval: { enum: ["month", "year"] }, until: { type: ["string", "integer", "null"], description: "a date; null is open-ended (comps only)" }, when: { enum: ["now", "period_end"] } }, actions: {
    grant: planAction("grant", "give a free plan to someone without one (not where dodo bills)", ["plan", "interval", "until"], ["plan"], (args, live, detail) => {
      if (live) throw new ToolError("This person already has a live plan. Change it instead.");
      if (!detail.billing.grants) throw new ToolError(`Plans can't be granted here: billing runs on ${detail.billing.provider}.`);
      const until = args.until === undefined || args.until === null ? null : timeOf(args.until, "until");
      return { body: { plan: args.plan, interval: args.interval ?? "month", until }, effects: [`They get ${String(args.plan)} free, ${until === null ? "open-ended" : `until ${day(until)}`}.`, "Its cloud starts, which we pay for, and they may be emailed when it is ready."] };
    }),
    change: planAction("change", "move to another plan; \"free\" ends it now", ["plan", "subscription"], ["plan"], (args, live) => args.plan === "free" ? { body: { plan: "free" }, effects: endNow(live!) } : { body: { plan: args.plan }, effects: ["A charge sends them a receipt."], preview: true }),
    interval: planAction("interval", "bill monthly or yearly", ["interval", "subscription"], ["interval"], args => ({ body: { interval: args.interval }, effects: ["A charge sends them a receipt."], preview: true })),
    set_end: planAction("set_end", "move the next renewal, or a comp's end", ["until", "subscription"], ["until"], args => ({ body: { until: args.until === null ? null : timeOf(args.until, "until") }, effects: [], preview: true })),
    cancel: planAction("cancel", "end it now or at the period's end", ["when", "subscription"], ["when"], (args, live) => ({ body: { when: args.when }, effects: args.when === "now" ? endNow(live!) : [`It stays until ${live!.openEnded ? "an open end" : day(live!.periodEnd)}, then ends. Nothing is refunded.`, "They are emailed that it was cancelled."] })),
    keep: planAction("keep", "undo a cancel that has not happened yet", ["subscription"], [], (_args, live) => ({ body: {}, effects: [live!.cancelAtPeriodEnd ? `It renews again: ${dollars(live!.totalCents)} on ${day(live!.periodEnd)}.` : "It is not set to end, so this changes nothing."] })),
    comp: planAction("comp", "turn a plan left from the provider's other mode into a free comp", ["subscription"], [], (_args, live) => {
      if (!live!.leftover) throw new ToolError("Only a plan made in the payment provider's other mode can become a comp.");
      return { body: {}, effects: ["It becomes free and open-ended, and nothing bills it again."] };
    }),
  } },
  { name: "trial", title: "Free trial", about: "The way back when the trial rules were wrong about a person. Why they acted is in `trialScore` on the `people` and `clouds` answers.", properties: { id: text("the account's id (acct_…)") }, actions: {
    allow: { about: "vouch for an account: it is never scored again, and a paused trial of it runs again with the time it lost", twice: true, takes: ["id"], needs: ["id"], routes: ["POST /users/:id/trial-allow", "GET /users/:id"],
      async plan(args, client) {
        const { id, detail } = await person(args, client), score = detail.account.trialScore ?? null, paused = score?.done === "paused", told = (part: { score: number; line: number; facts: Array<{ points: number; words: string }> }) => `${part.score} of ${part.line} points (${part.facts.map(fact => `${fact.words}: ${fact.points}`).join("; ") || "nothing"})`;
        return { method: "POST", path: `/users/${id}/trial-allow`, body: { confirm: id }, subject: `${detail.account.email} (${id})${paused ? ", whose free trial is paused" : ""}`, state: { account: id, email: detail.account.email, done: score?.done ?? "none", since: score?.since ?? null },
          effects: ["The trial rules never look at this account again.", ...(paused ? ["Its paused trial runs again now, with the time it lost added to its end, and its cloud starts.", "It renews at the new end if the payment provider still can; one the provider already ended runs its time and ends without a charge."] : ["Nothing of it is paused now. A cloud blocked for abuse stays blocked: lift that with cloud_power unblock."]),
            ...(score ? [`Sign-up: ${told(score.signup)}.`, ...(score.use ? [`Machine: ${told(score.use)}.`] : [])] : [])] };
      } },
  } },
  { name: "admin_role", title: "Admin role", about: "Gives or takes the limited growth role in the admin panel.", properties: { id: text("the account's id"), role: { enum: ["growth", "none"] } }, actions: {
    set: { about: "set the role", twice: true, takes: ["id", "role"], needs: ["id", "role"], routes: ["POST /users/:id/admin-role", "GET /users/:id"],
      async plan(args, client) {
        const { id, detail } = await person(args, client), role = args.role === "none" ? null : args.role;
        if (detail.account.admin?.owner) throw new ToolError("This account is already a full admin.");
        return { method: "POST", path: `/users/${id}/admin-role`, body: { role }, subject: `${detail.account.email} (${id})`, state: { account: id, email: detail.account.email, role: detail.account.admin?.role ?? null },
          effects: [role ? "They can open the admin panel's traffic and revenue pages, without people's names or addresses." : "They can no longer open the admin panel."] };
      } },
  } },
  { name: "bug_report_status", title: "Bug report status", about: "Sets the status of 1 to 200 reports. \"fixed\" asks twice: the app tells whoever sent it.",
    properties: { ids: { type: "array", items: { type: "string" }, minItems: 1, maxItems: 200 }, status: { enum: ["new", "looking", "fixed", "wont-fix"] }, fixed_in: text("with fixed: the release, like 0.2.51") }, actions: {
    set: { about: "set the status", twice: args => args.status === "fixed", takes: ["ids", "status", "fixed_in"], needs: ["ids", "status"], routes: ["PATCH /bug-reports/:id", "POST /bug-reports/bulk"],
      async plan(args, client) {
        const ids = reportIds(args);
        if (args.fixed_in !== undefined && args.status !== "fixed") throw new ToolError("fixed_in goes with status fixed only.");
        const change = { status: args.status, ...(args.fixed_in === undefined ? {} : { fixedIn: args.fixed_in }) };
        const effects = args.status === "fixed" ? [`${ids.length} report${ids.length === 1 ? "" : "s"} marked fixed${args.fixed_in ? ` in ${String(args.fixed_in)}` : ""}. The app tells each sender.`] : [];
        const told = args.status === "fixed" ? await Promise.all(ids.slice(0, 3).map(id => named(id, async () => (await client.json<{ report: { description: string } }>(`/bug-reports/${id}`)).report.description))) : [];
        const subject = `${[...told, ...ids.slice(told.length, 20)].join(", ")}${ids.length > 20 ? ` and ${ids.length - 20} more` : ""}`;
        const row = (value: unknown) => { const { id, status, fixedIn } = value as Record<string, unknown>; return { id, status, fixedIn }; };
        return ids.length === 1 ? { method: "PATCH", path: `/bug-reports/${ids[0]}`, body: change, subject, effects, keep: answer => row(answer.report) }
          : { method: "POST", path: "/bug-reports/bulk", body: { ids, ...change }, subject, effects, keep: answer => { const changed = (answer.reports as unknown[]).map(row); return { changed: changed.length, unknown: ids.filter(id => !changed.some(item => item.id === id)), reports: changed }; } };
      } },
  } },
  { name: "note", title: "Notes", about: "Notes on the traffic chart and on people. Saves at once.", properties: { text: text("the note"), at: { type: ["string", "integer"], description: "chart: its day, a date or ms" }, id: text("edit: the chart note's id; person: the account's id") }, actions: {
    add: { about: "put a note on the traffic chart", takes: ["text", "at"], needs: ["text", "at"], routes: ["POST /notes"], plan: args => ({ method: "POST", path: "/notes", body: { text: args.text, at: timeOf(args.at, "at") }, effects: [] }) },
    edit: { about: "change a chart note", takes: ["id", "text", "at"], needs: ["id", "text", "at"], routes: ["PATCH /notes/:id"], plan: args => ({ method: "PATCH", path: `/notes/${idOf(args.id, /^note_[A-Za-z0-9_-]{6,20}$/, "id")}`, body: { text: args.text, at: timeOf(args.at, "at") }, effects: [] }) },
    person: { about: "add a note to a person's history (kept for good)", takes: ["id", "text"], needs: ["id", "text"], routes: ["POST /users/:id/plan"], plan: args => ({ method: "POST", path: `/users/${idOf(args.id, ACCOUNT, "id")}/plan`, body: { action: "note", text: args.text }, effects: [], keep: () => ({ saved: true }) }) },
  } },
  { name: "ops_run", title: "Ops run", about: "Small service jobs. Runs at once.", properties: { id: text("mute: the incident's id"), hours: whole("mute: for how long, 0 unmutes; longer than 24 is ops_change", 0, SHORT_MUTE_HOURS) }, actions: {
    collect: { about: "refresh the ops numbers now", takes: [], routes: ["POST /ops/collect"], plan: () => ({ method: "POST", path: "/ops/collect", body: {}, effects: [] }) },
    sync_revenue: { about: "read missing payments from the provider", takes: [], routes: ["POST /revenue/sync"], plan: () => ({ method: "POST", path: "/revenue/sync", body: {}, effects: [] }) },
    mute: { about: "stop an incident's emails for up to a day", takes: ["id", "hours"], needs: ["id", "hours"], routes: ["POST /incidents/:id/mute"], plan: args => ({ method: "POST", path: `/incidents/${idOf(args.id, /^[0-9a-f]{20}$/, "id")}/mute`, body: { hours: args.hours }, effects: [] }) },
  } },
  { name: "ops_change", title: "Ops change", about: "Service changes that reach everyone, send email or delete.", properties: { id: text("the relay's, incident's or chart note's id"), hours: whole("mute: for how long", SHORT_MUTE_HOURS + 1, 2160), limits: { type: "object", additionalProperties: { type: ["number", "boolean", "null"] }, description: "relay limits to change, named as `ops` view relays shows them; null is off, paused: true stops new tunnels" } }, actions: {
    relay_limits: { about: "change a relay's limits or pause new tunnels", twice: true, takes: ["id", "limits"], needs: ["id", "limits"], routes: ["PUT /ops/relays/:id/limits", "GET /ops/relays"],
      async plan(args, client) {
        const id = idOf(args.id, /^[a-z][a-z0-9-]{1,30}$/, "id"), limits = args.limits as Record<string, unknown>;
        const relay = (await client.json<{ relays: Array<{ id: string; label: string; ok: boolean; stats: { limits: Record<string, unknown> } | null }> }>("/ops/relays")).relays.find(item => item.id === id);
        if (!relay?.stats) throw new ToolError(relay ? "This relay's limits can't be read now, so they can't be changed safely." : `There is no relay ${id}.`);
        const now = relay.stats.limits, changed = Object.entries(limits).filter(([key, value]) => (now[key] ?? null) !== value);
        const unknown = Object.keys(limits).filter(key => !(key in now));
        if (unknown.length) throw new ToolError(`This relay has no limit called ${unknown.join(", ")}. It has ${Object.keys(now).join(", ")}.`);
        if (!changed.length) throw new ToolError("Those limits are already set.");
        return { method: "PUT", path: `/ops/relays/${id}/limits`, body: Object.fromEntries(changed), subject: `relay ${id}, ${relay.label}`, state: { relay: id, now: Object.fromEntries(changed.map(([key]) => [key, now[key] ?? null])) },
          effects: [...changed.map(([key, value]) => `${key}: ${String(now[key] ?? "off")} to ${String(value ?? "off")}`), "Everyone on this relay gets the new limits within about 10 seconds. Tunnels already on stay on."],
          keep: answer => ({ relay: id, limits: (answer.relay as { stats: { limits: unknown } | null }).stats?.limits }) };
      } },
    mute: { about: "stop an incident's emails for more than a day", twice: true, takes: ["id", "hours"], needs: ["id", "hours"], routes: ["POST /incidents/:id/mute", "GET /incidents"], plan: async (args, client) => ({ method: "POST", path: `/incidents/${idOf(args.id, /^[0-9a-f]{20}$/, "id")}/mute`, body: { hours: args.hours },
      subject: `incident ${await named(String(args.id), async () => { const found = (await client.json<{ incidents: Array<{ id: string; name: string; message: string }> }>("/incidents", { query: { limit: 200 } })).incidents.find(item => item.id === args.id); return found && `${found.name}: ${found.message}`; })}`,
      effects: [`Nobody is emailed about this incident for ${Math.round(Number(args.hours) / 24 * 10) / 10} days, even if it gets worse.`] }) },
    test_alert: { about: "send a test alert email", twice: true, takes: [], routes: ["POST /incidents/test"], plan: () => ({ method: "POST", path: "/incidents/test", body: {}, subject: "the alert emails", effects: ["A test alert is emailed to the alert addresses."] }) },
    delete_note: { about: "delete a note from the traffic chart", twice: true, takes: ["id"], needs: ["id"], routes: ["DELETE /notes/:id", "GET /web"], plan: async (args, client) => ({ method: "DELETE", path: `/notes/${idOf(args.id, /^note_[A-Za-z0-9_-]{6,20}$/, "id")}`, body: {}, subject: `note ${await named(String(args.id), async () => (await client.json<{ notes?: Array<{ id: string; text: string }> }>("/web", { query: { from: Date.now() - 400 * 86_400_000, to: Date.now() } })).notes?.find(note => note.id === args.id)?.text)}`, effects: ["The note is gone from the chart for good."] }) },
  } },
];
function endNow(live: Subscription) {
  return [`Their ${live.plan ?? "plan"} ends today${live.dodo ? " and the payment provider stops billing it" : ""}. Nothing is refunded.`, ...(live.cloudId ? ["Their cloud stops, and its data is deleted after the usual grace days."] : []), "They may be emailed about it. A new plan would need a new checkout."];
}

const single = (tool: ActionTool) => Object.keys(tool.actions).length === 1;
export const asksTwice = (tool: ActionTool) => Object.values(tool.actions).some(action => action.twice);
export function actionSchema(tool: ActionTool) {
  const names = Object.keys(tool.actions), required = single(tool) ? [...tool.actions[names[0]!]!.needs ?? []] : ["action"];
  return { type: "object", additionalProperties: false, required, properties: { ...(single(tool) ? {} : { action: { enum: names } }), ...tool.properties, ...(asksTwice(tool) ? { confirm: text("the code the first call gave") } : {}) } };
}
export function actionAbout(tool: ActionTool) {
  const twice = asksTwice(tool) ? " Asks twice: the first call changes nothing and says exactly what would happen, with a confirm code. The second, with the same arguments and `confirm`, puts it to the person at the computer, and runs only on their yes." : "";
  if (single(tool)) return `${tool.about}${twice}`;
  return `${tool.about}${twice}\nActions:\n${Object.entries(tool.actions).map(([name, action]) => `- ${name}: ${action.about}${action.takes.length ? ` (${action.takes.map(arg => action.needs?.includes(arg) ? `${arg}*` : arg).join(", ")})` : ""}`).join("\n")}`;
}
