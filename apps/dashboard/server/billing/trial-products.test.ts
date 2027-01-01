// scripts/dodo-plan-products.ts --trials against a stand-in for dodo on this machine: no real provider is ever asked
import { execFile } from "node:child_process";
import { createServer, type Server } from "node:http";
import { fileURLToPath } from "node:url";
import { afterEach, expect, it } from "vitest";
import { dodoCart, trialProduct } from "./pricing.ts";
import { BILLING_CONFIG, paidTrialConfig, TRIAL_PRODUCT_KEYS } from "./plans.ts";

const script = fileURLToPath(new URL("../../../../scripts/dodo-plan-products.ts", import.meta.url)), servers: Server[] = [];
afterEach(async () => { for (const server of servers.splice(0)) await new Promise<void>(resolve => { server.close(() => resolve()); server.closeAllConnections(); }); });
type Product = { product_id: string; metadata: Record<string, unknown> } & Record<string, unknown>;
const KEY = "fixture-key-never-printed", IDS = { "desktop_shared_s:month": "pdt_plus_m", "desktop_shared_s:year": "pdt_plus_y", "plan_pro:month": "pdt_pro_m", "plan_pro:year": "pdt_pro_y" };

async function dodo(accepts: Array<"test" | "live">) {
  const price = (cents: number, unit: string) => ({ type: "recurring_price", currency: "USD", price: cents, discount: 0, purchasing_power_parity: false, tax_inclusive: false, payment_frequency_count: 1, payment_frequency_interval: unit, subscription_period_count: 10, subscription_period_interval: "Year", trial_period_days: 0 });
  const products = new Map<string, Product>(([["pdt_plus_m", "dusk cloud plus (monthly)", 2000, "Month"], ["pdt_plus_y", "dusk cloud plus (yearly)", 20000, "Year"], ["pdt_pro_m", "dusk cloud pro (monthly)", 5000, "Month"], ["pdt_pro_y", "dusk cloud pro (yearly)", 50000, "Year"]] as const)
    .map(([id, name, cents, unit]) => [id, { product_id: id, name, description: `${name} for bots`, tax_category: "saas", addons: ["adn_member", "adn_disk"], metadata: {}, price: price(cents, unit) }]));
  const writes: string[] = [];
  const server = createServer((req, res) => {
    const chunks: Buffer[] = []; req.on("data", chunk => chunks.push(chunk as Buffer)); req.on("end", () => {
      const [, mode, what, id] = req.url!.split("?")[0]!.split("/"), send = (status: number, value: unknown) => { res.writeHead(status, { "content-type": "application/json" }); res.end(JSON.stringify(value)); };
      if (!accepts.includes(mode as "test") || req.headers.authorization !== `Bearer ${KEY}` || what !== "products") return send(401, {});
      const body = chunks.length ? JSON.parse(Buffer.concat(chunks).toString("utf8")) as Record<string, unknown> : {};
      if (req.method !== "GET") writes.push(`${req.method} ${id ?? body.name}`);
      if (req.method === "POST") { const made = `pdt_new_${products.size}`; products.set(made, { ...body, metadata: body.metadata as Record<string, unknown>, product_id: made }); return send(200, products.get(made)); }
      if (req.method === "PATCH") { products.set(id!, { ...products.get(id!)!, ...body }); return send(200, {}); }
      return id ? send(products.has(id) ? 200 : 404, products.get(id) ?? {}) : send(200, { items: [...products.values()] });
    });
  });
  servers.push(server); await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
  const port = (server.address() as { port: number }).port;
  const run = (args: string[], env: Record<string, string> = {}) => new Promise<{ code: number; out: string }>(resolve => execFile(process.execPath, [script, "--trials", ...args], { env: { PATH: process.env.PATH, DUSK_DODO_FIXTURE: `http://127.0.0.1:${port}`, DUSK_DODO_API_KEY: KEY, DUSK_DODO_PRODUCTS: JSON.stringify(IDS), ...env } },
    (error, stdout, stderr) => resolve({ code: error ? Number(error.code) || 1 : 0, out: stdout + stderr })));
  return { products, writes, run };
}
const printed = (out: string) => JSON.parse(out.slice(out.indexOf("{"), out.lastIndexOf("}") + 1)) as Record<string, string>;

it("writes nothing on a dry run, then makes each trial product as its plan plus the charge today, and a second run finds them", async () => {
  const f = await dodo(["test"]), dry = await f.run([]);
  expect(dry.code).toBe(0); expect(dry.out).toContain("the key is a test key"); expect(dry.out).toContain("dry run"); expect(f.writes).toEqual([]);
  const done = await f.run(["--apply"]), add = printed(done.out);
  expect(Object.keys(add).sort()).toEqual([...TRIAL_PRODUCT_KEYS].sort()); expect(f.writes).toHaveLength(4); expect(done.out + dry.out).not.toContain(KEY);
  for (const [key, id] of Object.entries(add)) {
    const plan = f.products.get(IDS[key.slice(6) as keyof typeof IDS])!, made = f.products.get(id)!;
    expect(made).toMatchObject({ name: plan.name, description: plan.description, tax_category: plan.tax_category, addons: plan.addons, price: { ...(plan.price as object), trial_period_days: 3, trial_amount: 100, trial_apply_discounts: false } });
  }
  // the env was not updated yet: nothing is made twice, and the ids are said again. once it has them, all is quiet
  const again = await f.run(["--apply"]); expect(printed(again.out)).toEqual(add);
  const quiet = await f.run(["--apply"], { DUSK_DODO_PRODUCTS: JSON.stringify({ ...IDS, ...add }) }); expect(quiet.out).toContain("already has them all"); expect(f.writes).toHaveLength(4);
  // the plan's price moved: its trial product follows
  const plus = f.products.get("pdt_plus_m")!; (plus.price as { price: number }).price = 2500; const moved = await f.run(["--apply"]);
  expect(moved.out).toContain("update to match desktop_shared_s:month"); expect((f.products.get(add["trial_desktop_shared_s:month"]!)!.price as { price: number }).price).toBe(2500); expect(f.writes).toHaveLength(5);
});
it("tells live from test by the key, writes live only when told to, and stops where it can't be sure", async () => {
  const live = await dodo(["live"]);
  expect((await live.run([])).out).toContain("the key is a live key"); expect(await live.run(["--apply"])).toMatchObject({ code: 2, out: expect.stringContaining("--live") }); expect(live.writes).toEqual([]);
  expect(await live.run(["--apply", "--live"], { DUSK_DODO_MODE: "test" })).toMatchObject({ code: 2 }); expect(live.writes).toEqual([]);
  expect((await live.run(["--apply", "--live"], { DUSK_DODO_MODE: "live" })).code).toBe(0); expect(live.writes).toHaveLength(4);
  expect((await (await dodo([])).run([])).code).toBe(2); expect((await (await dodo(["test", "live"])).run([])).code).toBe(2);
  const short = await dodo(["test"]); expect(await short.run(["--apply"], { DUSK_DODO_PRODUCTS: "{}" })).toMatchObject({ code: 2, out: expect.stringContaining("has no desktop_shared_s:month to copy") }); expect(short.writes).toEqual([]);
});
it("never touches a plan's own product: a trial key that names one, or another trial's, stops it before anything is written", async () => {
  const f = await dodo(["live"]), before = structuredClone([...f.products]);
  for (const wrong of [{ "trial_plan_pro:month": "pdt_pro_m" }, { "trial_plan_pro:month": "pdt_plus_y" }, { "trial_plan_pro:month": "pdt_x", "trial_plan_pro:year": "pdt_x" }]) {
    expect(await f.run(["--apply", "--live"], { DUSK_DODO_PRODUCTS: JSON.stringify({ ...IDS, ...wrong }) })).toMatchObject({ code: 2, out: expect.stringContaining("nothing was written") }); }
  // the same mistake in the product's own metadata
  f.products.get("pdt_pro_m")!.metadata = { dusk_key: "trial_plan_pro:month" }; expect(await f.run(["--apply", "--live"])).toMatchObject({ code: 2 }); f.products.get("pdt_pro_m")!.metadata = {};
  expect(f.writes).toEqual([]); expect([...f.products]).toEqual(before);
});
it("a price field dodo works out by itself is neither sent nor compared", async () => {
  const f = await dodo(["test"]); for (const plan of f.products.values()) (plan.price as Record<string, unknown>).trial_type = "none";
  const add = printed((await f.run(["--apply"])).out); for (const id of Object.values(add)) { const price = f.products.get(id)!.price as Record<string, unknown>; expect(price).not.toHaveProperty("trial_type"); price.trial_type = "paid"; }
  expect((await f.run([])).out).not.toContain("update to match");
});
it("the paid trial is on only with all four products, and sells the same cart as another product", () => {
  const trials = Object.fromEntries(TRIAL_PRODUCT_KEYS.map(key => [key, `pdt_${key}`])), config = { ...BILLING_CONFIG, products: { ...IDS, ...trials }, trialPaid: paidTrialConfig(undefined, trials) };
  expect(config.trialPaid).toEqual({ cents: 100 }); expect(paidTrialConfig("off", trials)).toBeNull(); expect(paidTrialConfig("", { ...trials, "trial_plan_pro:year": "" })).toBeNull(); expect(() => paidTrialConfig("yes", trials)).toThrow("DUSK_TRIAL_PAID");
  const plus = { interval: "month" as const, license: { kind: "none" as const }, desktop: { kind: "shared_s" as const, region: "fsn1" } };
  expect(trialProduct(plus, config)).toBe("pdt_trial_desktop_shared_s:month"); expect(dodoCart(plus, config.products, config)![0]!.productId).toBe("pdt_plus_m");
  expect(trialProduct({ ...plus, license: { kind: "team", members: 2 }, desktop: { kind: "dedicated", region: "fsn1", spec: { vcpu: 8, ramGb: 16, diskGb: 160 } } }, config)).toBeNull(); expect(trialProduct(plus, { ...config, trialPaid: null })).toBeNull();
});
