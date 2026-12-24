import { createHmac } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { listenWebhookIngress, webhookCredential, type WebhookIngress } from "./webhook-ingress.ts";
import { SIGNATURE_MISMATCH, signatureProblem, type SigningScheme } from "./webhook-signing.ts";
import { WebhookManager } from "./webhooks.ts";

const now = Date.parse("2026-12-03T10:00:00Z");
const at = String(Math.floor(now / 1000));
const body = Buffer.from(JSON.stringify({ action: "opened", note: "café" }));
const hex = (key: string | Buffer, data: string | Buffer) => createHmac("sha256", key).update(data).digest("hex");
const b64 = (key: string | Buffer, data: string | Buffer) => createHmac("sha256", key).update(data).digest("base64");
const standardKey = "whsec_" + Buffer.from("standard-key-bytes").toString("base64");

const signed: Record<SigningScheme, { secret: string; headers: Record<string, string> }> = {
  github: { secret: "gh", headers: { "x-hub-signature-256": `sha256=${hex("gh", body)}` } },
  hmac: { secret: "plain", headers: { "x-signature": hex("plain", body) } },
  shopify: { secret: "shop", headers: { "x-shopify-hmac-sha256": b64("shop", body) } },
  stripe: { secret: "whsec_stripe", headers: { "stripe-signature": `t=${at},v1=${hex("whsec_stripe", Buffer.concat([Buffer.from(`${at}.`), body]))}` } },
  slack: { secret: "slk", headers: { "x-slack-request-timestamp": at, "x-slack-signature": `v0=${hex("slk", Buffer.concat([Buffer.from(`v0:${at}:`), body]))}` } },
  standard: { secret: standardKey, headers: { "webhook-id": "msg_1", "webhook-timestamp": at, "webhook-signature": `v1,${b64(Buffer.from("standard-key-bytes"), Buffer.concat([Buffer.from(`msg_1.${at}.`), body]))}` } },
};

describe("webhook signatures", () => {
  it.each(Object.keys(signed) as SigningScheme[])("%s: takes a good signature and refuses a changed body, a missing one and the wrong secret", (scheme) => {
    const { secret, headers } = signed[scheme];
    expect(signatureProblem(scheme, secret, body, headers, now)).toBeNull();
    expect(signatureProblem(scheme, secret, Buffer.concat([body, Buffer.from(" ")]), headers, now)).toBe(SIGNATURE_MISMATCH);
    expect(signatureProblem(scheme, scheme === "standard" ? "whsec_b3RoZXI=" : `${secret}x`, body, headers, now)).not.toBeNull();
    expect(signatureProblem(scheme, secret, body, {}, now)).toMatch(/missing/);
  });

  it.each(["stripe", "slack", "standard"] as const)("%s: refuses a replay older than five minutes", (scheme) => {
    const { secret, headers } = signed[scheme];
    expect(signatureProblem(scheme, secret, body, headers, now + 6 * 60_000)).toMatch(/too old/);
  });
});

describe("a webhook that requires a signature", () => {
  let dir: string;
  let ingress: WebhookIngress;
  let manager: WebhookManager;
  const queued: unknown[] = [];
  beforeAll(async () => {
    dir = mkdtempSync(join(tmpdir(), "dusk-webhook-signing-"));
    manager = new WebhookManager({ file: join(dir, "webhooks.json"), botState: () => "ready", enqueue: (input) => { queued.push(input); return { id: `run-${queued.length}` }; } });
    ingress = await listenWebhookIngress(manager, { port: 0 });
  });
  afterAll(async () => {
    await new Promise<void>((resolve) => ingress.server.close(() => resolve()));
    rmSync(dir, { recursive: true, force: true });
  });

  it("runs only signed deliveries, shows the secret once, and keeps it sealed on disk", async () => {
    const created = manager.create({ name: "Pull requests", prompt: "Review it", botId: "maus-1" });
    const url = webhookCredential(ingress.baseUrl, created.webhook.endpointId, created.secret).url;
    const post = (headers: Record<string, string>) => fetch(url, { method: "POST", headers: { "content-type": "application/json", ...headers }, body });
    expect((await post({})).status).toBe(202);

    expect(() => manager.setSigning(created.webhook.id, { scheme: "stripe" })).toThrow(/paste/);
    const set = manager.setSigning(created.webhook.id, { scheme: "github" })!;
    expect(set.secret).toMatch(/^whsig_/);
    expect(set.webhook.signing).toEqual({ scheme: "github" });
    expect(JSON.stringify(manager.list())).not.toContain(set.secret);
    expect(readFileSync(join(dir, "webhooks.json"), "utf8")).not.toContain(set.secret);

    const unsigned = await post({});
    expect(unsigned.status).toBe(401);
    expect(await unsigned.json()).toEqual({ error: "Webhook signature is missing (X-Hub-Signature-256)" });
    expect((await post({ "x-hub-signature-256": `sha256=${hex("wrong", body)}` })).status).toBe(401);
    expect(queued).toHaveLength(1);
    expect((await post({ "x-hub-signature-256": `sha256=${hex(set.secret, body)}` })).status).toBe(202);
    expect(queued).toHaveLength(2);
    expect(manager.listAttempts().filter((attempt) => attempt.outcome === "rejected").map((attempt) => attempt.statusCode)).toEqual([401, 401]);

    const rotated = manager.setSigning(created.webhook.id, { scheme: "github" })!;
    expect(rotated.secret).not.toBe(set.secret);
    expect((await post({ "x-hub-signature-256": `sha256=${hex(set.secret, body)}` })).status).toBe(401);
    expect(manager.clearSigning(created.webhook.id)?.signing).toBeUndefined();
    expect((await post({})).status).toBe(202);
  });
});
