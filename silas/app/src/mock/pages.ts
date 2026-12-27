import { emit } from "@tauri-apps/api/event";
import type { Chat, Message, Page, PageBlock, Sharing } from "../lib/types";

const HOUR = 3_600_000;
const now = Date.now();

const applications: string[][] = [
  ["[Northwind](https://jobs.northwind.example)", "Senior Platform Engineer", "Interview", "185,000", "2 Dec"],
  ["Contoso", "Staff Engineer", "Applied", "210,000", "4 Dec"],
  ["Fabrikam", "Platform Lead", "Applied", "178,000", "5 Dec"],
  ["Tailspin", "Staff SRE", "Offer", "198,500", "21 Nov"],
  ["Litware", "Senior Backend Engineer", "Rejected", "160,000", "18 Nov"],
  ["Proseware", "Principal Engineer", "Interview", "225,000", "9 Dec"],
  ["Adatum", "Platform Engineer", "Applied", "150,000", "11 Dec"],
  ["Woodgrove", "Senior SRE", "Applied", "", "12 Dec"],
  ["Lucerne", "Staff Platform Engineer", "Interview", "205,000", "13 Dec"],
  ["Alpine", "Infrastructure Lead", "Applied", "190,000", "15 Dec"],
  ["Trey", "Senior Engineer", "Rejected", "155,000", "15 Nov"],
  ["Wingtip", "Staff Engineer", "Applied", "202,000", "16 Dec"],
];

const jobs: PageBlock[] = [
  { type: "stats", stats: [{ label: "Applications", value: "12", note: "3 more than last week" }, { label: "Interviews", value: "3", note: "Next one Tue 10:00" }, { label: "Reply rate", value: "50%", note: "6 of 12" }] },
  { type: "text", text: "**Tailspin made an offer.** Proseware pays the most and has asked for a second interview, so answer Tailspin after Thursday." },
  { type: "chart", title: "Applications sent each week", kind: "line", labels: ["10 Nov", "17 Nov", "24 Nov", "1 Dec", "8 Dec", "15 Dec"], series: [{ name: "Sent", values: [1, 2, 0, 3, 4, 2] }, { name: "Replies", values: [0, 1, 1, 1, 2, 1] }] },
  { type: "heading", text: "Applications" },
  { type: "table", title: "", columns: ["Company", "Role", "Status", "Salary", "Sent"], rows: applications },
  { type: "chart", title: "Where they stand", kind: "share", labels: ["Applied", "Interview", "Rejected", "Offer"], series: [{ name: "Applications", values: [6, 3, 2, 1] }] },
  { type: "chart", title: "Average salary by role", kind: "bar", labels: ["Principal", "Staff", "Lead", "Senior"], series: [{ name: "Salary", values: [225000, 203875, 184000, 166667] }] },
  { type: "checklist", title: "This week", items: [{ text: "Prepare for the Proseware interview", done: false }, { text: "Send references to Tailspin", done: true }, { text: "Follow up with Contoso", done: false }] },
  { type: "button", label: "Look for new roles", routine: "New roles scan" },
];

const launch: PageBlock[] = [
  { type: "heading", text: "Who does what" },
  { type: "checklist", title: "Before Friday", items: [{ text: "Announcement draft", done: true }, { text: "Dry run", done: false }] },
];

const pages: Page[] = [
  { id: "page-jobs", botId: "bot-rivet", title: "Job applications", blocks: jobs, createdAt: now - 80 * HOUR, updatedAt: now - HOUR, canUndo: true },
  { id: "page-launch", botId: "bot-nova", title: "Beta launch plan", blocks: launch, createdAt: now - 90 * HOUR, updatedAt: now - 20 * HOUR, canUndo: false },
];
const earlier = new Map<string, PageBlock[]>([["page-jobs", structuredClone(jobs)]]);

const attachment = (page: Page) => ({ id: `att-${page.id}`, name: page.title, path: page.id, mime: "application/x-silas-page", size: 0, preview: null }) as unknown as Message["attachments"][number];

export function addPageCards(chats: Chat[]) {
  const last = chats.find((c) => c.id === "chat-rivet-1")?.messages.at(-1);
  if (last) last.attachments = [attachment(pages[0])];
}

/** A turn that makes a page, so the pane can be seen opening. */
export function newPage(chat: Chat): Message["attachments"] {
  const page: Page = { id: `page-${pages.length + 1}`, botId: chat.botId ?? "", title: "Weekend plan", blocks: structuredClone(launch), createdAt: Date.now(), updatedAt: Date.now(), canUndo: false };
  pages.unshift(page);
  void emit("page:changed", { ...page, chatId: chat.id, created: true });
  return [attachment(page)];
}

const sharing: Sharing = { account: null, address: null, problem: null, shares: [] };

function sharingMock(cmd: string, args: Record<string, any>) {
  const share = sharing.shares.find((s) => s.pageId === args.id);
  const page = pages.find((p) => p.id === args.id);
  let answer: unknown;
  switch (cmd) {
    case "cloudflare_connect":
      if (args.token.length < 30) throw "That doesn't look like a Cloudflare token. Copy it again from the page where you made it.";
      if (!args.account) return [{ id: "one", name: "Avery's account" }, { id: "two", name: "Side project" }];
      sharing.account = "Avery's account";
      answer = [];
      break;
    case "cloudflare_address_set":
      if (args.name === "taken") throw "That address is taken. Try another one.";
      sharing.address = args.name;
      break;
    case "cloudflare_disconnect":
      Object.assign(sharing, { account: null, address: null, shares: [] });
      answer = null;
      break;
    case "page_share":
      if (share) share.pageUpdatedAt = page!.updatedAt;
      else sharing.shares.push({ pageId: args.id, link: `https://silas-pages-1f0c2a7b.${sharing.address}.workers.dev/8c1d5e0f3b7a4926a1c4d2e8f6b09753`, pageUpdatedAt: page!.updatedAt, live: false });
      break;
    case "page_share_live":
      share!.live = args.live;
      if (args.live) share!.pageUpdatedAt = page!.updatedAt;
      break;
    case "page_unshare":
      sharing.shares = sharing.shares.filter((s) => s !== share);
  }
  if (cmd !== "page_shares") void emit("page:shared");
  return answer === undefined ? structuredClone(sharing) : answer;
}

export function pagesMock(cmd: string, args: Record<string, any>) {
  if (/^cloudflare_|share/.test(cmd)) return sharingMock(cmd, args);
  if (cmd === "page_list") return pages.map(({ id, botId, title, updatedAt }) => ({ id, botId, title, updatedAt })).sort((a, b) => b.updatedAt - a.updatedAt);
  const page = pages.find((p) => p.id === args.id);
  if (!page) throw "This page was deleted.";
  switch (cmd) {
    case "page_tick": {
      const block = page.blocks[args.tick.block];
      if (block.type === "checklist") block.items[args.tick.item].done = args.tick.done;
      page.updatedAt = Date.now();
      break;
    }
    case "page_undo":
      page.blocks = earlier.get(page.id) ?? page.blocks;
      Object.assign(page, { canUndo: false, updatedAt: Date.now() });
      break;
    case "page_delete":
      pages.splice(pages.indexOf(page), 1);
      void emit("page:removed", { id: page.id });
      return true;
  }
  return structuredClone(page);
}
