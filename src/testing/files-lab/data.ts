// The shop's files with the fuller contents a large preview shows, and the words each direction says about them.
import { BOTS, FILES, NOW, routineOf, scheduleWords, type LabFile } from "../shop-lab-data";

const MORE: Record<string, Partial<LabFile>> = {
  f1: { grid: [["Mug", "Ours", "Glaze & Co", "North Kiln"], ["Speckled 12oz", "$38", "$34", "$36"], ["Moss glaze", "$42", "$44", "$41"], ["Tall latte", "$36", "$36", "$35"], ["Espresso pair", "$48", "$52", "$49"], ["Ash glaze", "$40", "$43", "$40"], ["Sake cups (2)", "$29", "$31", "$32"]] },
  f2: { lines: ["Subject: The moss glaze is back", "We fired forty more this week, and they went faster than the first batch.", "Also: the speckled mug, now $4 under the big shops.", "Story: why the moss glaze runs green at the rim and brown at the foot.", "Product: the tall latte, back in ash."] },
  f4: { grid: [["Date", "Order", "Amount", "Reason"], ["2 Dec", "4480", "$38", "Chipped rim"], ["2 Dec", "4471", "$42", "Wrong glaze"], ["27 Nov", "4402", "$36", "Never arrived"], ["21 Nov", "4366", "$48", "Changed mind"], ["14 Nov", "4310", "$50", "Cracked in post"]] },
  f7: { lines: ["Payout to Lloyds ****2291", "Arrives 1 Dec 2026", "Gross $2,214.60", "Fees $74.05", "Net $2,140.55"] },
  f9: { lines: ["Return to: Clay Street Pottery", "Order 4471, 1 mug", "USPS Ground Advantage", "Tracking 9400 1118 9922 3410 5581 06"] },
  f10: { lines: ["Mug prices, ours vs theirs", "Six mugs, twelve weeks, three shops"] },
  f12: { grid: [["Order", "Date", "Item", "Qty", "Total", "Paid"], ["4462", "30 Nov", "Moss glaze", "2", "$84", "Card"], ["4461", "30 Nov", "Speckled 12oz", "1", "$38", "Card"], ["4460", "29 Nov", "Espresso pair", "1", "$48", "PayPal"], ["4459", "29 Nov", "Tall latte", "3", "$108", "Card"], ["4458", "28 Nov", "Ash glaze", "1", "$40", "Card"]] },
  f13: { lines: ["Glaze & Co, wholesale 2027", "Stoneware, porcelain, seconds", "Minimum order 24 pieces", "Prices before tax, shipping from Leeds"] },
  f11: { lines: ["Checkout loads 2.4 MB of scripts; 1.1 MB is the reviews widget.", "The shipping step makes 3 calls that could be one.", "Fonts load twice on the product page.", "Fix first: lazy-load the reviews widget, about 0.9s faster on phones."] },
  f14: { lines: ["Six mugs under $50", "For the coffee person, the tea person, and the one who only drinks water.", "Moss glaze, $42", "Espresso pair, $48"] },
};

export const LAB_FILES: LabFile[] = FILES.map((file) => ({ ...file, ...MORE[file.id] })).sort((a, b) => b.at - a.at);

export type Category = "documents" | "sheets" | "images" | "pages" | "downloads" | "uploads";
export const CATEGORIES: Array<{ id: Category; label: string; one: string }> = [
  { id: "documents", label: "Documents", one: "documents" },
  { id: "sheets", label: "Sheets", one: "sheets" },
  { id: "images", label: "Images", one: "images" },
  { id: "pages", label: "Pages and apps", one: "pages or apps" },
  { id: "downloads", label: "Downloads", one: "downloads" },
  { id: "uploads", label: "Uploads", one: "uploads" },
];

export function categoryOf(file: LabFile): Category {
  if (file.from.kind === "upload") return "uploads";
  if (file.from.kind === "download") return "downloads";
  if (file.kind === "image") return "images";
  if (file.kind === "page" || file.kind === "app") return "pages";
  if (file.kind === "sheet" || file.kind === "export") return "sheets";
  return "documents";
}

/** Who or what made it, in a few words: the routine's name, Chat, the site it came from, or You. */
export function madeBy(file: LabFile): string {
  const from = file.from;
  if (from.kind === "routine") return routineOf(from.routineId).name;
  if (from.kind === "chat") return "Chat";
  if (from.kind === "download") return from.site;
  return from.who;
}

/** The moment it came from, as a sentence. */
export function sourceLine(file: LabFile): { quote?: string; text: string } {
  const from = file.from;
  if (from.kind === "chat") return { quote: from.line, text: `In ${from.threadName}` };
  if (from.kind === "routine") {
    const routine = routineOf(from.routineId);
    return { text: `${routine.name} made this. ${scheduleWords(routine)}` };
  }
  if (from.kind === "download") return { text: `Downloaded from ${from.site}` };
  return { text: `${from.who} added this` };
}

export function matches(file: LabFile, query: string): boolean {
  const words = query.trim().toLowerCase();
  if (!words) return true;
  const bot = BOTS.find((one) => one.id === file.botId)!;
  const source = sourceLine(file);
  return [file.name, bot.name, source.text, source.quote ?? "", madeBy(file)].some((text) => text.toLowerCase().includes(words));
}

const DAY = 86_400_000;
const startOf = (time: number) => { const day = new Date(time); day.setHours(0, 0, 0, 0); return day.getTime(); };

export function dayLabel(time: number): string {
  const today = startOf(NOW);
  const day = startOf(time);
  if (day === today) return "Today";
  if (day === today - DAY) return "Yesterday";
  const weekStart = today - ((new Date(NOW).getDay() + 6) % 7) * DAY;
  if (day >= weekStart) return new Date(time).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
  if (day >= weekStart - 7 * DAY) return "Last week";
  return "Earlier";
}

export function clock(time: number): string {
  return new Date(time).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
}

export const kindWord: Record<LabFile["kind"], string> = {
  document: "Document", sheet: "Sheet", page: "Web page", image: "Image", pdf: "PDF", export: "CSV export", app: "App",
};
