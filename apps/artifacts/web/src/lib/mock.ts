// A local stand-in for the artifacts service, for `VITE_ARTIFACTS_MOCK=1` dev runs and screenshots only. The names and
// numbers are invented sample data. `?as=stranger|anon|member` views as someone else, `?gate=1` makes the account too
// new for link sharing, `?conflict=1` makes the first save collide with a bot's, `?empty=1` starts with nothing.
// `?pending=1` adds two invites waiting for Sid to accept or decline. `/a/abrokenchart0000000000` is an app that throws on
// load. `duskMockBotSave(id)` in the console saves a new version as a bot and returns its number.
import { markdownLines } from "../../../../../shared/documents";
import type { Reply, Transport } from "./api";
import type { ArtifactListItem, ArtifactMeta, ArtifactShare, ArtifactVersionMeta, Member, MemberRole, PendingInvite } from "./contract";

const params = new URLSearchParams(typeof location === "undefined" ? "" : location.search);
const viewer = params.get("as") ?? "owner";
const MIN = 60_000;
const now = Date.now();

interface Stored {
  meta: ArtifactMeta;
  lastEditedBy?: { name: string; bot?: string };
  versions: Array<ArtifactVersionMeta & { content: string }>;
  members: Member[];
  ownerId: string;
}

const ME = { id: "u_sid", name: "Sid", email: "sid@example.test" };

const PRICING = `<!doctype html>
<html><head><meta charset="utf-8"><title>Pricing calculator</title>
<style>
  :root { color-scheme: light; }
  body { margin: 0; font: 15px/1.5 -apple-system, system-ui, sans-serif; background: #f4f1ea; color: #1f2a1f; }
  main { max-width: 640px; margin: 48px auto; padding: 0 24px; }
  h1 { font-size: 30px; font-weight: 500; letter-spacing: -0.02em; margin: 0 0 6px; }
  p.lead { margin: 0 0 28px; color: #5b6656; }
  .row { display: flex; justify-content: space-between; align-items: center; padding: 14px 0; border-bottom: 1px solid #ddd6c8; }
  input[type=range] { width: 260px; accent-color: #2f6b3a; }
  .total { margin-top: 28px; padding: 22px 24px; background: #2f6b3a; color: #fff; border-radius: 14px; display: flex; justify-content: space-between; align-items: baseline; }
  .total b { font-size: 34px; font-weight: 500; letter-spacing: -0.02em; }
</style></head>
<body><main>
  <h1>Garden plot pricing</h1>
  <p class="lead">Pick a bed size and how often we water. The yearly price updates as you go.</p>
  <div class="row"><span>Bed size, m²</span><span><input id="size" type="range" min="2" max="40" value="12"> <output id="sizeOut">12</output></span></div>
  <div class="row"><span>Waterings a week</span><span><input id="water" type="range" min="0" max="7" value="3"> <output id="waterOut">3</output></span></div>
  <div class="row"><span>Compost delivery</span><span><input id="compost" type="checkbox" checked></span></div>
  <div class="total"><span>Per year</span><b id="total">$0</b></div>
</main>
<script>
  const $ = (id) => document.getElementById(id);
  function update() {
    const size = +$("size").value, water = +$("water").value, compost = $("compost").checked;
    $("sizeOut").textContent = size; $("waterOut").textContent = water;
    $("total").textContent = "$" + (size * 18 + water * 52 + (compost ? 64 : 0)).toLocaleString();
  }
  for (const id of ["size", "water", "compost"]) $(id).addEventListener("input", update);
  update();
</script></body></html>`;

const HABITS = `import { useState } from "react";
import { Check } from "lucide-react";

const DAYS = ["M", "T", "W", "T", "F", "S", "S"];
const START = [
  { name: "Walk 20 minutes", done: [1, 1, 0, 1, 1, 0, 0] },
  { name: "Read before bed", done: [1, 0, 1, 1, 0, 1, 0] },
  { name: "No phone at dinner", done: [0, 1, 1, 1, 1, 1, 0] },
];

export default function Habits() {
  const [habits, setHabits] = useState(START);
  const toggle = (h, d) => setHabits(habits.map((x, i) => i !== h ? x : { ...x, done: x.done.map((v, j) => j === d ? 1 - v : v) }));
  return (
    <main className="mx-auto max-w-lg p-8 font-sans">
      <h1 className="text-2xl font-medium tracking-tight">This week</h1>
      {habits.map((h, i) => (
        <div key={h.name} className="mt-5 flex items-center justify-between">
          <span>{h.name}</span>
          <div className="flex gap-1.5">
            {DAYS.map((d, j) => (
              <button key={j} onClick={() => toggle(i, j)} className={"size-8 rounded-full text-xs " + (h.done[j] ? "bg-emerald-600 text-white" : "bg-stone-100 text-stone-500")}>
                {h.done[j] ? <Check size={14} className="mx-auto" /> : d}
              </button>
            ))}
          </div>
        </div>
      ))}
    </main>
  );
}
`;

const BROKEN = `<!doctype html>
<html><head><meta charset="utf-8"><title>Weekly sales</title>
<style>body { margin: 0; font: 15px/1.5 system-ui, sans-serif; background: #f6f4ef; color: #22221f; } main { max-width: 640px; margin: 48px auto; padding: 0 24px; }</style></head>
<body><main><h1 style="font-weight:500">Weekly sales</h1><canvas id="chart"></canvas></main>
<script>
  const rows = [["Mon", 412], ["Tue", 388], ["Wed", 503]];
  new SalesChart(document.getElementById("chart"), { rows });
</script></body></html>`;

const LAUNCH = `# Q4 launch plan

We ship the phone app's group chats on 9 December, with the desktop update the same morning.

## What ships
- Group chats on the phone, with every bot in the room
- Files a bot makes open in one tap
- Read receipts, off by default

## Owners
| Area | Owner | Status |
|---|---|---|
| Phone release | Maya | In review |
| Site and changelog | Nova (bot) | Drafted |
| Support replies | Priya | Not started |

## Open questions
1. Do we hold the Android build until the store review clears?
2. Who writes the launch post?
`;

const NOTES = `# Interview notes: Maya R.

Product designer, 6 years, last at a travel startup.

- Strong on systems; showed a token migration she led across 40 screens
- Asked good questions about how bots hand work to people
- Wants to work mostly async

Next step: a paid two-day trial in the second week of December.
`;

const OFFSITE = `# Team offsite agenda

Lisbon, 14 to 16 January. Flights land by noon on the 14th.

## Day 1
- 14:00 Check in at the flat on Rua da Rosa
- 16:00 Walk to the river, dinner at 20:00

## Day 2
- 09:30 Roadmap for the first half
- 13:00 Lunch
- 14:30 Each person demos one thing they built this year
`;

const CHECKLIST = `# Onboarding checklist

For a new support teammate's first week.

- [ ] Get a dusk bot account and join the support room
- [ ] Read the ten most common questions
- [ ] Shadow two live chats
- [ ] Answer five tickets with a reviewer
`;

function versions(content: string, count: number, authors: Array<{ name: string; bot?: string }>, via: ArtifactVersionMeta["via"][], updatedAt: number, notes: string[] = []) {
  return Array.from({ length: count }, (_, i) => {
    const n = i + 1;
    const author = n === count ? authors[0] : authors[(count - n) % authors.length];
    const how: ArtifactVersionMeta["via"] = author.bot ? "bot" : via.includes("snapshot") && n % 3 === 1 ? "snapshot" : "editor";
    return { n, via: how, author, note: notes[count - n], bytes: content.length - (count - n) * 37, createdAt: updatedAt - (count - n) * 47 * MIN,
      content: n === count ? content : content.replace(/\n## [^\n]+\n[\s\S]*$/, "\n").replace("<h1>Garden plot pricing</h1>", n % 2 ? "<h1>Plot pricing</h1>" : "<h1>Garden plots</h1>") };
  });
}

function make(input: Partial<ArtifactMeta> & Pick<ArtifactMeta, "id" | "title" | "kind" | "format">, content: string, opts: {
  head: number; ago: number; by: { name: string; bot?: string }; createdBy: ArtifactMeta["createdBy"]; level: ArtifactShare["level"];
  owner?: { id: string; name: string }; members?: Member[]; views?: number; notes?: string[];
}): Stored {
  const updatedAt = now - opts.ago * MIN;
  const owner = opts.owner ?? ME;
  const mine = owner.id === ME.id;
  return {
    ownerId: owner.id,
    lastEditedBy: opts.by,
    members: opts.members ?? [],
    meta: {
      state: "active", head: opts.head, share: { level: opts.level, linkRole: "view", pinnedVersion: null }, role: mine ? "owner" : "editor",
      owner: { name: owner.name }, createdBy: opts.createdBy, createdAt: updatedAt - opts.head * 60 * MIN, updatedAt, viewCount: opts.views ?? 0,
      url: `/a/${input.id}`, ...input,
    },
    versions: versions(content, opts.head, [opts.by, { name: "Sid" }], input.kind === "doc" ? ["snapshot", "bot", "editor"] : ["bot", "editor", "bot"], updatedAt, opts.notes),
  };
}

const id = (s: string) => `a${s.padEnd(21, "0").slice(0, 21)}`;

const seed = (): Stored[] => params.get("empty") ? [] : [
  make({ id: id("launchplan"), title: "Q4 launch plan", kind: "doc", format: "pm" }, LAUNCH, {
    head: 12, ago: 3, by: { name: "Nova", bot: "Nova" }, createdBy: { kind: "bot", botName: "Nova" }, level: "invited",
    members: [
      { id: "m1", email: "maya@example.test", name: "Maya Rossi", role: "editor", accepted: true },
      { id: "m2", email: "priya@example.test", name: "Priya Raman", role: "viewer", accepted: true },
      { id: "m3", email: "tom@example.test", role: "commenter", accepted: false },
    ],
  }),
  make({ id: id("pricingcalc"), title: "Garden plot pricing", kind: "app", format: "html" }, PRICING, {
    head: 4, ago: 26, by: { name: "Quill", bot: "Quill" }, createdBy: { kind: "bot", botName: "Quill" }, level: "link", views: 148,
    notes: ["Totals round to whole dollars", "Added compost delivery", "Slider for waterings"],
  }),
  make({ id: id("brokenchart"), title: "Weekly sales chart", kind: "app", format: "html" }, BROKEN, {
    head: 2, ago: 8, by: { name: "Tally", bot: "Tally" }, createdBy: { kind: "bot", botName: "Tally" }, level: "private",
  }),
  make({ id: id("offsite"), title: "Team offsite agenda", kind: "doc", format: "pm" }, OFFSITE, {
    head: 6, ago: 95, by: { name: "Priya Raman" }, createdBy: { kind: "person" }, level: "invited", owner: { id: "u_priya", name: "Priya Raman" },
  }),
  make({ id: id("habits"), title: "Habit tracker", kind: "app", format: "jsx" }, HABITS, {
    head: 7, ago: 60 * 5, by: { name: "Sid" }, createdBy: { kind: "person" }, level: "public", views: 1204,
  }),
  make({ id: id("checklist"), title: "Onboarding checklist", kind: "doc", format: "pm" }, CHECKLIST, {
    head: 3, ago: 60 * 26, by: { name: "Rivet", bot: "Rivet" }, createdBy: { kind: "bot", botName: "Rivet" }, level: "private",
  }),
  make({ id: id("mayanotes"), title: "Interview notes: Maya R.", kind: "doc", format: "pm" }, NOTES, {
    head: 1, ago: 60 * 24 * 3, by: { name: "Sid" }, createdBy: { kind: "person" }, level: "private",
  }),
];

let store = seed();
let invites: Array<PendingInvite & { format: ArtifactMeta["format"]; content: string }> = params.has("pending") ? [
  { id: id("seedorder"), title: "Seed order for spring", kind: "doc", format: "pm", owner: { name: "Maya Rossi" }, invitedBy: { name: "Maya Rossi" }, role: "editor", invitedAt: now - 40 * MIN,
    content: "# Seed order for spring\n\n- Chard, two packets\n- Bush beans, 500 g\n- Marigolds for the borders\n" },
  { id: id("standtally"), title: "Farm stand tally", kind: "app", format: "html", owner: { name: "Priya Raman" }, invitedBy: { name: "Priya Raman" }, role: "viewer", invitedAt: now - 60 * 7 * MIN,
    content: "<!doctype html><html><body style=\"font:15px system-ui;margin:40px\"><h1 style=\"font-weight:500\">Farm stand tally</h1><p>Saturday: 46 bunches, $212</p></body></html>" },
] : [];
let conflictArmed = params.has("conflict");

const ok = (data: unknown, status = 200): Reply => ({ status, data });
const fail = (status: number, error: string, extra: Record<string, unknown> = {}): Reply => ({ status, data: { error, ...extra } });

function present(s: Stored): ArtifactListItem {
  const role = viewer === "owner" ? s.meta.role : viewer === "member" ? "viewer" : s.meta.share.level === "link" || s.meta.share.level === "public" ? "viewer" : "none";
  const head = s.versions[s.versions.length - 1];
  return {
    ...s.meta, role,
    owner: viewer === "anon" || viewer === "stranger" ? null : s.meta.owner,
    viewCount: role === "owner" ? s.meta.viewCount : 0,
    lastEditedBy: s.lastEditedBy,
    ...(s.meta.kind === "doc" ? { lines: markdownLines(head.content, 6) } : {}),
  };
}

const strip = ({ content: _c, ...v }: ArtifactVersionMeta & { content: string }): ArtifactVersionMeta => v;

function bump(s: Stored, content: string, author: { name: string; bot?: string }, via: ArtifactVersionMeta["via"], note?: string) {
  const n = s.meta.head + 1;
  s.versions.push({ n, via, author, note, bytes: content.length, createdAt: Date.now(), content });
  s.meta = { ...s.meta, head: n, updatedAt: Date.now() };
  s.lastEditedBy = author;
}

Object.assign(globalThis, {
  duskMockBotSave(artifactId: string) {
    const s = store.find((x) => x.meta.id === artifactId);
    if (!s) return null;
    const head = s.versions[s.versions.length - 1];
    const by = s.lastEditedBy?.bot ? s.lastEditedBy : { name: "Quill", bot: "Quill" };
    bump(s, head.content.replace("</main>", "  <p style=\"margin-top:18px;color:#5b6656\">Prices include tax.</p>\n</main>").replace("Q4 launch plan", "Q4 launch plan (updated)"), by, "bot", "Bot edit");
    return s.meta.head;
  },
});

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export const mockTransport: Transport = async (method, rawPath, body) => {
  await wait(120);
  const url = new URL(rawPath, "http://mock.local");
  const parts = url.pathname.split("/").filter(Boolean).slice(1);
  const b = (body ?? {}) as Record<string, unknown>;
  if (parts[0] === "me") {
    if (viewer === "anon") return ok({ account: null });
    return ok({ account: viewer === "owner" ? ME : { id: "u_x", name: "Alex", email: "alex@example.test" }, csrf: "mock-csrf",
      shareGate: params.has("gate") ? { until: Date.now() + 14 * 60 * MIN } : null });
  }
  if (parts[0] === "artifact-invites") {
    return method === "GET" ? ok({ invites: invites.map(({ content: _c, format: _f, ...i }) => i) }) : fail(404, "not_found");
  }
  if (parts[0] === "artifacts" && parts[2] === "invite" && method === "POST") {
    const at = invites.find((i) => i.id === parts[1]);
    if (!at) return fail(404, "not_found");
    invites = invites.filter((i) => i !== at);
    if (parts[3] === "decline") return ok({ ok: true });
    const joined = make({ id: at.id, title: at.title, kind: at.kind, format: at.format }, at.content, {
      head: 3, ago: 0, by: at.invitedBy, createdBy: { kind: "person" }, level: "invited", owner: { id: `u_${at.owner.name.toLowerCase().replace(/\W/g, "")}`, name: at.owner.name },
    });
    joined.meta = { ...joined.meta, role: at.role };
    store = [joined, ...store];
    return ok({ artifact: present(joined) });
  }
  if (parts[0] !== "artifacts") return fail(404, "not_found");
  if (parts.length === 1) {
    if (method === "GET") {
      const tab = url.searchParams.get("tab") ?? "all";
      const q = (url.searchParams.get("q") ?? "").toLowerCase();
      const rows = store.filter((s) => s.meta.state === "active")
        .filter((s) => tab === "mine" ? s.ownerId === ME.id : tab === "shared" ? s.ownerId !== ME.id : tab === "bots" ? s.meta.createdBy.kind === "bot" : true)
        .filter((s) => !q || s.meta.title.toLowerCase().includes(q))
        .sort((x, y) => y.meta.updatedAt - x.meta.updatedAt)
        .map(present);
      return ok({ artifacts: rows, next: null });
    }
    if (method === "POST") {
      const created = make({ id: `a${Math.random().toString(36).slice(2).padEnd(21, "0").slice(0, 21)}`, title: String(b.title), kind: b.kind as "doc", format: b.format as "pm" },
        String(b.content ?? ""), { head: 1, ago: 0, by: { name: "Sid" }, createdBy: { kind: "person" }, level: "private" });
      store = [created, ...store];
      return ok({ artifact: present(created), version: strip(created.versions[0]) }, 201);
    }
  }
  const s = store.find((x) => x.meta.id === parts[1]);
  const role = s ? present(s).role : "none";
  if (!s || role === "none") return fail(404, "not_found");
  const head = s.versions[s.versions.length - 1];
  const sub = parts[2];
  if (!sub) {
    if (method === "GET") return ok({ artifact: present(s), version: strip(head), content: head.content, viewer: { id: viewer === "anon" ? null : `p_${viewer}_${s.meta.id.slice(1, 9)}`, role: present(s).role } });
    if (method === "PATCH") { s.meta = { ...s.meta, title: String(b.title).slice(0, 120) }; return ok({ artifact: present(s) }); }
    if (method === "DELETE") { s.meta = { ...s.meta, state: "trashed" }; return ok({ ok: true }); }
  }
  if (sub === "versions") {
    if (parts[3] && parts[4] === "restore") {
      const from = s.versions.find((v) => v.n === Number(parts[3]));
      if (!from) return fail(404, "not_found");
      bump(s, from.content, { name: "Sid" }, "restore", `Restored v${from.n}`);
      return ok({ artifact: present(s), version: strip(s.versions[s.versions.length - 1]) });
    }
    if (parts[3]) {
      const v = s.versions.find((x) => x.n === Number(parts[3]));
      return v ? ok({ version: strip(v), content: v.content }) : fail(404, "not_found");
    }
    if (method === "GET") return ok({ versions: s.versions.map(strip).reverse(), next: null });
    if (method === "POST") {
      if (conflictArmed) {
        conflictArmed = false;
        bump(s, head.content.replace("</main>", "  <p style=\"margin-top:18px;color:#5b6656\">Prices include tax.</p>\n</main>"), { name: "Quill", bot: "Quill" }, "bot", "Added a tax note");
        return fail(409, "conflict", { head: s.meta.head });
      }
      if (Number(b.baseVersion) !== s.meta.head) return fail(409, "conflict", { head: s.meta.head });
      bump(s, String(b.content), { name: "Sid" }, "editor", b.note ? String(b.note) : undefined);
      return ok({ artifact: present(s), version: strip(s.versions[s.versions.length - 1]) });
    }
  }
  if (sub === "share" && method === "PUT") {
    const next = b as unknown as ArtifactShare;
    if (params.has("gate") && (next.level === "link" || next.level === "public")) return fail(403, "share_gate", { until: Date.now() + 14 * 60 * MIN });
    s.meta = { ...s.meta, share: next };
    return ok({ artifact: present(s), share: next });
  }
  if (sub === "members") {
    if (!parts[3] && method === "GET") return ok({ members: s.members });
    // an address at a domain starting "new" stands for someone with no dusk bot account
    const notAUser = (email: string) => /@new[^@]*$/.test(email);
    if ((!parts[3] || parts[3] === "invite" || parts[3] === "lookup") && method === "POST") {
      const email = String(b.email).trim().toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return fail(400, "invalid", { message: "Enter an email address." });
      if (parts[3] === "lookup") return ok(notAUser(email) ? { status: "not_a_user" } : { status: "user", name: email.split("@")[0] });
      if (!parts[3] && notAUser(email)) return ok({ status: "not_a_user", email });
      const accepted = !notAUser(email);
      const member: Member = { id: email, email, role: b.role as MemberRole, accepted, ...(accepted ? { name: email.split("@")[0] } : {}) };
      s.members = [...s.members.filter((m) => m.email !== email), member];
      if (s.meta.share.level === "private") s.meta = { ...s.meta, share: { ...s.meta.share, level: "invited" } };
      return ok(accepted ? { status: "added", member, members: s.members } : { status: "invited", mailed: true, member, members: s.members }, 201);
    }
    const m = s.members.find((x) => x.id === parts[3]);
    if (!m) return fail(404, "not_found");
    if (method === "PATCH") { m.role = b.role as MemberRole; return ok({ member: m, members: s.members }); }
    if (method === "DELETE") { s.members = s.members.filter((x) => x !== m); return ok({ ok: true }); }
  }
  if (sub === "report") return ok({ ok: true });
  if (sub === "view") { s.meta = { ...s.meta, viewCount: s.meta.viewCount + 1 }; return ok({ ok: true }); }
  if (sub === "live-token") return fail(503, "unavailable");
  return fail(404, "not_found");
};
