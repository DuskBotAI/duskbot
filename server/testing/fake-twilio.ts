import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { twilioSignature } from "../messengers/sms.ts";

export interface FakeTwilioCall {
  method: string;
  path: string;
  auth?: string;
  params: Record<string, string>;
}

/** A loopback Twilio REST API for Account, IncomingPhoneNumbers and Messages. */
export async function startFakeTwilio(options: {
  accountSid: string;
  authToken: string;
  phoneNumber: string;
  phoneSid?: string;
}) {
  const phoneSid = options.phoneSid ?? "PN" + "a".repeat(32);
  const calls: FakeTwilioCall[] = [];
  const messages: Array<{ sid: string; from: string; to: string; body: string }> = [];
  let nextMessage = 1;
  let smsUrl = "";

  const server = createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", "http://127.0.0.1");
    const reply = (status: number, value: unknown) => {
      res.writeHead(status, { "content-type": "application/json" });
      res.end(JSON.stringify(value));
    };
    const chunks: Buffer[] = [];
    for await (const chunk of req) chunks.push(chunk as Buffer);
    const raw = Buffer.concat(chunks).toString("utf8");
    const params = Object.fromEntries(new URLSearchParams(raw).entries());
    const auth = typeof req.headers.authorization === "string" ? req.headers.authorization : undefined;
    calls.push({ method: req.method ?? "GET", path: url.pathname, ...(auth ? { auth } : {}), params: { ...Object.fromEntries(url.searchParams), ...params } });

    const expected = `Basic ${Buffer.from(`${options.accountSid}:${options.authToken}`, "utf8").toString("base64")}`;
    if (auth !== expected) return reply(401, { message: "Authenticate", code: 20003 });

    if (req.method === "GET" && url.pathname === `/2010-04-01/Accounts/${options.accountSid}.json`) {
      return reply(200, { sid: options.accountSid, friendly_name: "Fake Twilio" });
    }
    if (req.method === "GET" && url.pathname === `/2010-04-01/Accounts/${options.accountSid}/IncomingPhoneNumbers.json`) {
      const wanted = url.searchParams.get("PhoneNumber");
      const numbers = !wanted || wanted === options.phoneNumber
        ? [{ sid: phoneSid, phone_number: options.phoneNumber, sms_url: smsUrl }]
        : [];
      return reply(200, { incoming_phone_numbers: numbers });
    }
    if (req.method === "POST" && url.pathname === `/2010-04-01/Accounts/${options.accountSid}/IncomingPhoneNumbers/${phoneSid}.json`) {
      if (params.SmsUrl) smsUrl = params.SmsUrl;
      return reply(200, { sid: phoneSid, phone_number: options.phoneNumber, sms_url: smsUrl });
    }
    if (req.method === "POST" && url.pathname === `/2010-04-01/Accounts/${options.accountSid}/Messages.json`) {
      const sid = `SM${String(nextMessage++).padStart(32, "0")}`;
      messages.push({ sid, from: params.From ?? "", to: params.To ?? "", body: params.Body ?? "" });
      return reply(200, { sid, status: "queued" });
    }
    return reply(404, { message: "Not Found", code: 20404 });
  });

  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  return {
    origin: `http://127.0.0.1:${port}`,
    calls: () => calls.slice(),
    messages: () => messages.slice(),
    smsUrl: () => smsUrl,
    /** Sign a form body the way Twilio would for posting to our door. */
    sign(url: string, params: Record<string, string>): string {
      return twilioSignature(options.authToken, url, params);
    },
    close: () => new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve()))),
  };
}

export type FakeTwilio = Awaited<ReturnType<typeof startFakeTwilio>>;
