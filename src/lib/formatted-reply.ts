import { CARD_OPEN, cardBlocks, parseCard } from "../../shared/chat-card";

export interface ReplyBlock {
  kind: "prose" | "table" | "card";
  text: string;
}

const PIPE_ROW = /^ {0,3}\|/;
const DELIMITER_ROW = /^ {0,3}\|?(?: *:?-+:? *\|)+(?: *:?-+:? *)?$/;
const FENCE = /^ {0,3}(```|~~~)/;

/** A reply as prose, tables and chat cards; a card block that holds no card stays in the prose around it. */
export function splitReplyBlocks(text: string): ReplyBlock[] {
  const cards = cardBlocks(text);
  if (!cards.some((block) => block.kind === "card")) return splitTables(text);
  const blocks: ReplyBlock[] = [];
  let prose = "";
  const flush = () => { if (prose.trim()) blocks.push(...splitTables(prose)); prose = ""; };
  for (const block of cards) {
    if (block.kind === "card" && parseCard(block.body!, { open: block.text.split("\n", 1)[0]!.endsWith(CARD_OPEN) })) {
      flush();
      blocks.push({ kind: "card", text: block.text });
    } else prose += `${prose && "\n\n"}${block.text}`;
  }
  flush();
  return blocks.length ? blocks : [{ kind: "prose", text }];
}

/** Splits a reply into prose and its tables, so Simple mode can draw each table as its own card. A table starts at a
 * top-level line opening with "|" that a delimiter row follows, and runs while its lines open with "|"; nothing inside a
 * code fence counts. A reply with no table comes back as one prose block. */
function splitTables(text: string): ReplyBlock[] {
  const lines = text.split(/\r?\n/);
  const blocks: ReplyBlock[] = [];
  const push = (kind: ReplyBlock["kind"], chunk: string[]) => {
    const body = chunk.join("\n").replace(/^\n+|\n+$/g, "");
    if (!body.trim()) return;
    const last = blocks.at(-1);
    if (kind === "prose" && last?.kind === "prose") last.text = `${last.text}\n\n${body}`;
    else blocks.push({ kind, text: body });
  };
  let prose: string[] = [];
  let fence: string | null = null;
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index]!;
    const marker = FENCE.exec(line)?.[1];
    if (marker && (!fence || marker === fence)) fence = fence ? null : marker;
    if (fence || marker || !PIPE_ROW.test(line) || !DELIMITER_ROW.test(lines[index + 1] ?? "")) {
      prose.push(line);
      continue;
    }
    let end = index + 2;
    while (end < lines.length && PIPE_ROW.test(lines[end]!)) end++;
    push("prose", prose);
    prose = [];
    push("table", lines.slice(index, end));
    index = end - 1;
  }
  push("prose", prose);
  return blocks.length ? blocks : [{ kind: "prose", text }];
}
