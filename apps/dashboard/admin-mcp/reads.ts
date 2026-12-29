type Arg = "id" | "q" | "filter" | "status" | "days" | "from" | "to" | "limit" | "cursor" | "surface" | "dimension" | "where" | "mode" | "minutes" | "name" | "account" | "range" | "image" | "theme" | "kind" | "source";
export interface View {
  /** `:id` and `:dimension` come from the arguments */
  path: string; about: string;
  /** the arguments it takes, and the query name each goes out as when it differs */
  args?: Partial<Record<Arg, string>>;
  needs?: readonly Arg[]; fixed?: Record<string, string>;
  /** `cursor` counts rows, so the next one is worked out here */
  offset?: true;
  /** answers from a kept read that may be hours old unless asked with a new key */
  kept?: "short" | "heavy";
  answer?: "json" | "image" | "csv";
}
export interface ReadTool { name: string; title: string; about: string; views: Record<string, View> }
const span = { days: "days", from: "from", to: "to" } as const, page = { limit: "limit", cursor: "before" } as const;

/** every read the admin panel makes, by area */
export const READ_TOOLS: readonly ReadTool[] = [
  { name: "people", title: "People", about: "Accounts, visitors and subscribers. Looking at one person is written to the audit log.", views: {
    list: { path: "/v2/people", about: "accounts, newest activity first, with plan and money", args: { q: "q", limit: "limit", cursor: "cursor" }, kept: "heavy" },
    anonymous: { path: "/v2/people", about: "visitors and installs that never signed in", fixed: { kind: "anonymous" }, args: { q: "q", days: "days", ...page }, kept: "heavy" },
    person: { path: "/v2/people/:id", about: "one person: money, timeline, sessions (acct_…, a visitor id or install:…)", needs: ["id"] },
    accounts: { path: "/users", about: "this service's accounts; filter all|paying|cloud|app", args: { q: "q", filter: "filter", limit: "limit", cursor: "offset" }, offset: true, kept: "short" },
    account: { path: "/users/:id", about: "one account in full: subscriptions, payments, devices, clouds, audit. Read this before changing a plan", needs: ["id"] },
    subscribers: { path: "/subscribers", about: "filter trial|cancelling|paid|payment_problem|cancelled|all", args: { filter: "filter" }, kept: "heavy" },
    subscriber: { path: "/subscribers/:id", about: "one subscriber's use, reports and cancel answers", needs: ["id"] },
    journeys: { path: "/journeys", about: "visits joined per person; filter all|signups|customers", args: { ...span, filter: "only", q: "q" }, kept: "heavy" },
    journey: { path: "/journeys/:id", about: "one person's journey", needs: ["id"] },
  } },
  { name: "money", title: "Money", about: "Payments and revenue, in cents. Live and test money are never mixed.", views: {
    payments: { path: "/v2/payments", about: "who paid what; mode live|test|all, status paid|refunded|partially_refunded|failed", args: { mode: "mode", status: "status", q: "q", ...page }, kept: "heavy" },
    revenue: { path: "/revenue", about: "mrr, churn, refunds, risk, feed; days 7 to 400, mode live|test|all", args: { days: "days", mode: "mode" }, kept: "heavy" },
    margin: { path: "/revenue/infra", about: "this month's cloud cost and margin per customer", kept: "heavy" },
  } },
  { name: "clouds", title: "Clouds", about: "Customers' cloud computers. `actions` on a row says what can be done to it now.", views: {
    list: { path: "/clouds", about: "status live|all|running|provisioning|stopped|…", args: { status: "status" }, kept: "short" },
    usage: { path: "/clouds/:id/usage", about: "one cloud's measured use", needs: ["id"] },
  } },
  { name: "bug_reports", title: "Bug reports", about: "Reports and feedback sent from the app.", views: {
    list: { path: "/bug-reports", about: "newest first; status new|looking|fixed|wont-fix, theme from the answer's themes", args: { status: "status", theme: "theme", ...page } },
    one: { path: "/bug-reports/:id", about: "one report with its diagnostics", needs: ["id"] },
    image: { path: "/bug-reports/:id/images/:image", about: "a picture that came with it, numbered from 0", needs: ["id", "image"], answer: "image" },
  } },
  { name: "feedback", title: "Feedback", about: "What people said and rated inside the app.", views: {
    list: { path: "/feedback", about: "kind bad|big|weekly", args: { kind: "kind", cursor: "before" }, kept: "short" },
  } },
  { name: "incidents", title: "Incidents", about: "Errors and outages the service grouped.", views: {
    list: { path: "/incidents", about: "newest first; source server|web|admin|log|ops|…", args: { source: "source", ...page } },
  } },
  { name: "traffic", title: "Traffic", about: "Site and app visits.", views: {
    summary: { path: "/v2/overview", about: "visitors, signups, paying and revenue per day", args: { days: "days" }, kept: "heavy" },
    totals: { path: "/overview", about: "totals, funnel, clouds by state; days 7 to 90", args: { days: "days" }, kept: "heavy" },
    web: { path: "/web", about: "the overview page's analytics; surface all|site|account|desktop|phone, where {country:\"IN\"}", args: { ...span, surface: "surface", where: "where" }, kept: "heavy" },
    breakdown: { path: "/web/:dimension", about: "every row of one dimension: channel source referrer campaign ref page entry exit country region city browser os device goal surface host keyword", needs: ["dimension"], args: { ...span, surface: "surface", where: "where" }, kept: "heavy" },
    funnel: { path: "/funnel", about: "mode visitors|signups", args: { ...span, mode: "mode" }, kept: "heavy" },
    live: { path: "/realtime", about: "who is on now; minutes 5 to 480", args: { minutes: "minutes" } },
    retention: { path: "/retention", about: "weekly return rates", kept: "heavy" },
  } },
  { name: "usage", title: "Usage", about: "What people do in the app.", views: {
    summary: { path: "/usage", about: "turns, engines, tools, frustrations, what to fix first", args: span, kept: "heavy" },
    app: { path: "/app", about: "app opens, versions, features", args: span, kept: "heavy" },
    product: { path: "/product", about: "activation and feature use", args: span, kept: "heavy" },
    events: { path: "/events", about: "raw events by name or account", args: { name: "name", account: "account", days: "days", ...page }, kept: "heavy" },
    experience: { path: "/experience", about: "errors, slowness and failures people met", args: span, kept: "heavy" },
    timeline: { path: "/experience/timeline", about: "one install's last 30 days", needs: ["id"], args: { id: "who" } },
  } },
  { name: "ops", title: "Ops", about: "The service itself.", views: {
    health: { path: "/health", about: "service, database, backup, checks, at-risk customers" },
    spend: { path: "/ops", about: "spend, limits, outliers, alert rules", kept: "short" },
    relays: { path: "/ops/relays", about: "link relays with load and limits" },
    sharing: { path: "/ops/sharing", about: "how sharing spreads", kept: "heavy" },
    accounts: { path: "/ops/accounts", about: "what each account costs; range month|last-month|7d", args: { range: "range" }, fixed: { all: "1" }, kept: "heavy" },
    audit: { path: "/audit", about: "every admin action, 100 at a time", args: { cursor: "before" } },
    me: { path: "/me", about: "who this is signed in as, and the service's version" },
  } },
  { name: "waitlist", title: "Waitlist", about: "People waiting.", views: {
    list: { path: "/waitlist", about: "newest first", args: { q: "q", limit: "limit", cursor: "offset" }, offset: true, kept: "short" },
    csv: { path: "/waitlist.csv", about: "the export's lines, `limit` from `cursor`; written to the audit log", args: { limit: "limit", cursor: "offset" }, answer: "csv" },
  } },
];

const text = (description: string) => ({ type: "string", description });
const either = (description: string) => ({ type: ["string", "integer"], description });
const whole = (description: string, minimum = 0) => ({ type: "integer", minimum, description });
const ARGS: Record<Arg, Record<string, unknown>> = {
  id: text("the record's id"), q: text("search"), filter: text("see the view"), status: text("see the view"), kind: text("see the view"), mode: text("see the view"), theme: text("a theme"), source: text("a source"),
  days: whole("how far back", 1), from: either("start: date or ms"), to: either("end: date or ms, default now"), limit: whole("rows to ask for", 1), cursor: either("`next` from the last answer"),
  surface: text("see the view"), dimension: text("see the view"), where: { type: "object", additionalProperties: { type: "string" }, description: "dimension: value filters" }, minutes: whole("window", 5), name: text("event name"), account: text("account id"),
  range: text("see the view"), image: whole("picture number"),
};
const SHARED = {
  fields: { type: "array", items: { type: "string" }, description: "dot paths to keep" },
  rows: { type: "integer", minimum: 1, maximum: 200, description: "longest list, default 25" }, skip: whole("where lists start"),
  tests: { type: "boolean", description: "with test accounts" }, money: { enum: ["live", "test", "all"], description: "default live" },
  own: { type: "boolean", description: "preview's own data" },
};
export const viewArgs = (view: View) => new Set<string>([...Object.keys(view.args ?? {}), ...view.needs ?? []]);

export function readSchema(tool: ReadTool) {
  const names = [...new Set(Object.values(tool.views).flatMap(view => [...viewArgs(view)]))] as Arg[], views = Object.keys(tool.views);
  return { type: "object", additionalProperties: false, ...(views.length > 1 ? { required: ["view"] } : {}),
    properties: { ...(views.length > 1 ? { view: { enum: views } } : {}), ...Object.fromEntries(names.map(name => [name, ARGS[name]])), ...SHARED } };
}
export function readAbout(tool: ReadTool) {
  const views = Object.entries(tool.views);
  if (views.length === 1) return `${tool.about} ${views[0]![1].about}. Takes ${[...viewArgs(views[0]![1])].join(", ")}.`;
  return `${tool.about}\nViews:\n${views.map(([name, view]) => { const args = [...viewArgs(view)]; return `- ${name}: ${view.about}${args.length ? ` (${args.map(arg => view.needs?.includes(arg as Arg) ? `${arg}*` : arg).join(", ")})` : ""}`; }).join("\n")}`;
}
