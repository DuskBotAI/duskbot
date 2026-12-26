import type { ServerResponse } from "node:http";
import { describe, expect, it, vi } from "vitest";

import { PURCHASE_REFUSAL, purchaseGate } from "../purchase-gate.ts";
import type { Message } from "../store.ts";
import { CONFIRM_PURCHASE_PATH, createPurchaseRoutes, personSaid, turnBrowserSessions } from "./purchases.ts";

const summary = { merchant: "Acme", items: [{ name: "Kettle", quantity: 1 }], total: "$45.00" };
const said = (text: string): Message => ({ id: `u${text.length}`, at: 1, role: "user", kind: "text", text }) as Message;
const turn = [
  { kind: "agents", botId: "b1", threadId: "t1", generation: "g1" },
  { kind: "browser", botId: "b1", threadId: "t1", generation: "g1", browserSession: "route-s1" },
  { kind: "browser", botId: "b1", threadId: "t1", generation: "g0", browserSession: "route-old" },
  { kind: "browser", botId: "b2", threadId: "t1", generation: "g1", browserSession: "route-other" },
];
const checkout = { content: [{ type: "text", text: 'Page t1: "Checkout" at https://shop.example/checkout\n- button "Place order" [ref=e9]' }] };

const b1t1 = { botId: "b1", threadId: "t1" };
type Turn = { botId: string; threadId: string; generation: string; capabilities: typeof turn };

function call(body: unknown, messages: Message[], answer: { ok: true; approved: true } | { ok: false; text: string } = { ok: true, approved: true }, asked: Turn = { ...b1t1, generation: "g1", capabilities: turn }) {
  const confirmPurchase = vi.fn(async () => answer);
  const route = createPurchaseRoutes({ hold: { confirmPurchase }, bot: (id) => ({ id, name: id, color: "green" }) as never, messagesFor: () => messages, turnCapabilities: () => asked.capabilities });
  const sent: Array<{ status: number; body: Record<string, unknown> }> = [];
  const json = ((_res: ServerResponse, status: number, payload: Record<string, unknown>) => { sent.push({ status, body: payload }); }) as never;
  const done = route({ method: "POST", path: CONFIRM_PURCHASE_PATH, res: {} as ServerResponse, json, botId: asked.botId, threadId: asked.threadId, readBody: async () => body, generation: asked.generation });
  return { done, sent, confirmPurchase };
}

describe("confirm_purchase", () => {
  it("lets the browser take the purchase's last step once the person confirmed", async () => {
    purchaseGate.observe("route-s1", checkout);
    expect(purchaseGate.check("route-s1", "agent_browser_click", { ref: "e9" }, b1t1)).toBe(PURCHASE_REFUSAL);
    const { done, sent, confirmPurchase } = call({ summary }, [said("buy the kettle")]);
    await done;
    expect(confirmPurchase).toHaveBeenCalledWith(expect.objectContaining({ recorded: false, summary: expect.objectContaining({ merchant: "Acme" }) }));
    expect(sent).toEqual([{ status: 200, body: { text: expect.stringMatching(/confirmed/) } }]);
    expect(purchaseGate.check("route-s1", "agent_browser_click", { ref: "e9" }, b1t1)).toBeNull();
    expect(purchaseGate.check("route-s1", "agent_browser_click", { ref: "e9" }, b1t1), "one step only").toBe(PURCHASE_REFUSAL);
    purchaseGate.forget("route-s1");
  });

  it("grants the browser sessions of the bot's own turn, never another turn's or bot's", () => {
    expect([...turnBrowserSessions({ turnCapabilities: () => turn }, "b1", "t1", "g1")]).toEqual(["route-s1"]);
  });

  it("a confirmation in one chat never lets the same bot's routine in another chat finish a purchase on its shared session", async () => {
    const shared = [
      { kind: "browser", botId: "scout", threadId: "t1", generation: "g1", browserSession: "route-scout" },
      { kind: "browser", botId: "scout", threadId: "t2", generation: "g5", browserSession: "route-scout" },
    ];
    purchaseGate.observe("route-scout", checkout);
    const { done, sent } = call({ summary }, [said("buy the kettle")], undefined, { botId: "scout", threadId: "t1", generation: "g1", capabilities: shared });
    await done;
    expect(sent[0]).toMatchObject({ status: 200 });
    expect(purchaseGate.check("route-scout", "agent_browser_click", { ref: "e9" }, { botId: "scout", threadId: "t2" }), "the routine's Place order").toBe(PURCHASE_REFUSAL);
    expect(purchaseGate.check("route-scout", "agent_browser_click", { ref: "e9" }, { botId: "scout", threadId: "t1" }), "the confirmed chat's own step").toBeNull();
    purchaseGate.forget("route-scout");
  });

  it("a confirmation to one bot never lets another bot on the same browser profile finish a purchase", async () => {
    const work = [
      { kind: "browser", botId: "a", threadId: "t1", generation: "g1", browserSession: "route-work" },
      { kind: "browser", botId: "b", threadId: "t2", generation: "g2", browserSession: "route-work" },
    ];
    purchaseGate.observe("route-work", checkout);
    const { done } = call({ summary }, [said("buy the kettle")], undefined, { botId: "a", threadId: "t1", generation: "g1", capabilities: work });
    await done;
    expect(purchaseGate.check("route-work", "agent_browser_click", { ref: "e9" }, { botId: "b", threadId: "t2" })).toBe(PURCHASE_REFUSAL);
    expect(purchaseGate.check("route-work", "agent_browser_click", { ref: "e9" }, { botId: "b", threadId: "t1" }), "bot b in a's chat").toBe(PURCHASE_REFUSAL);
    expect(purchaseGate.check("route-work", "agent_browser_click", { ref: "e9" }, { botId: "a", threadId: "t1" })).toBeNull();
    purchaseGate.forget("route-work");
  });

  it("a Cancel leaves the browser refusing", async () => {
    purchaseGate.observe("route-s1", checkout);
    const { done, sent } = call({ summary }, [], { ok: false, text: "dusk bot did not buy this: the user declined." });
    await done;
    expect(sent[0]).toMatchObject({ status: 409 });
    expect(purchaseGate.check("route-s1", "agent_browser_click", { ref: "e9" }, b1t1)).toBe(PURCHASE_REFUSAL);
    purchaseGate.forget("route-s1");
  });

  it("buys without asking only on the person's own words from their latest message", async () => {
    const latest = [said("Just order it, no need to ask me first.")];
    expect(personSaid(latest, "no need to ask me first")).toBe(true);
    expect(personSaid(latest, "buy anything you like")).toBe(false);
    expect(personSaid(latest, "ask")).toBe(false);
    expect(personSaid([said("Order it without asking."), said("Actually, wait.")], "Order it without asking")).toBe(false);

    const refused = call({ summary, without_asking: true, quote: "go ahead and buy" }, latest);
    await refused.done;
    expect(refused.sent[0]).toMatchObject({ status: 400 });
    expect(refused.confirmPurchase).not.toHaveBeenCalled();

    purchaseGate.observe("route-s1", checkout);
    const recorded = call({ summary, without_asking: true, quote: "no need to ask me first" }, latest);
    await recorded.done;
    expect(recorded.confirmPurchase).toHaveBeenCalledWith(expect.objectContaining({ recorded: true }));
    expect(purchaseGate.check("route-s1", "agent_browser_click", { ref: "e9" }, b1t1)).toBeNull();
    purchaseGate.forget("route-s1");
  });

  it("refuses a summary without a total", async () => {
    const { done, sent, confirmPurchase } = call({ summary: { merchant: "Acme", items: [{ name: "Kettle", quantity: 1 }] } }, []);
    await done;
    expect(sent[0]).toMatchObject({ status: 400, body: { error: expect.stringMatching(/total/) } });
    expect(confirmPurchase).not.toHaveBeenCalled();
  });
});
