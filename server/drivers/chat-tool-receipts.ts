import type { ChatReceipt, ChatReceipts, SendTurnInput } from "../contracts.ts";
import { mcpReceiptDigest as digest } from "../mcp-receipt-source.ts";
import type { ChatToolOperation, ChatToolResult } from "./chat-mcp-tools.ts";
import type { PreparedCall } from "./chat-tool-batches.ts";
import { receiptText } from "./openai-chat-carry.ts";

type Decision = { key?: string; askAgain: boolean; replay?: { title: string; result: ChatToolResult } };

function supersede(receipts: ChatReceipts, key: string, { name, args }: ChatToolOperation, receipt: ChatReceipt): void {
  if (receipt.status !== "completed" || !/(?:^|_)(?:set|update|edit|replace)(?:_|$)/i.test(name)) return;
  const target = args.id ?? args.document_id ?? args.path ?? args.name;
  if (target === undefined) return;
  receipt.replaces = digest([key.split(":")[0], name, target]);
  for (const [previous, entry] of receipts) if (entry.replaces === receipt.replaces) receipts.delete(previous);
}

/** A validated operation may have a result under a different provider call ID. A receipt never grants permission. */
export function createChatToolReceipts(turn: SendTurnInput, receipts: ChatReceipts, scrub: (text: string) => string) {
  const scope = (server: string, source: string) => digest([turn.threadId, turn.botId, server, source]);
  const denials = new Map<string, string>();
  const reconsider = new Set<string>();
  return {
    get denied() { return denials.size > 0; },
    deniedTools: () => [...new Set(denials.values())],
    mount(sources: ReadonlyMap<string, string>) {
      const mounted = new Set(Array.from(sources, ([server, source]) => scope(server, source)));
      for (const [key, receipt] of receipts) {
        if (receipt.status === "denied" && mounted.has(key.split(":")[0]!)) denials.set(key, receipt.title);
      }
    },
    afterInput(steered: boolean) {
      for (const [key, receipt] of receipts) {
        if (receipt.status === "denied" || (steered && receipt.status === "completed")) reconsider.add(key);
      }
    },
    batch(recovering: boolean) {
      const seen = new Set<string>();
      return (prepared: PreparedCall | Error): Decision => {
        if (!("operation" in prepared)) return { askAgain: false };
        const { server, source, name, args, command } = prepared.operation;
        const key = `${scope(server, source)}:${digest([name, args])}`;
        const earlier = receipts.get(key);
        const askAgain = prepared.shown.ask && reconsider.delete(key);
        const freshCheck = command && !recovering && !seen.has(key);
        seen.add(key);
        if (!earlier || askAgain || (freshCheck && earlier.status === "completed")) return { key, askAgain };
        const status = earlier.status === "uncertain" ? "outcome uncertain; verify its state" : `already ${earlier.status} for this request`;
        const result = { ok: earlier.status === "completed", text: `${earlier.text}\n[dusk bot: ${status}; not run again.]` };
        return { key, askAgain, replay: { title: earlier.title, result } };
      };
    },
    approvedAgain(key: string) {
      receipts.delete(key);
      denials.delete(key);
    },
    record(key: string, operation: ChatToolOperation, title: string, allowed: boolean | null, result: ChatToolResult) {
      if (allowed === false) denials.set(key, title);
      else if (operation.repeatable || (!result.ok && !result.uncertain)) return;
      const receipt: ChatReceipt = {
        status: allowed === false ? "denied" : result.ok ? "completed" : "uncertain",
        title, text: receiptText(scrub(result.text)),
      };
      supersede(receipts, key, operation, receipt);
      receipts.set(key, receipt);
    },
  };
}
