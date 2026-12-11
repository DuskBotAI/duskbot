// A notification seen on one device stays quiet on the others, on an isolated fixture with a push relay stub: a phone
// paired and registered for iPhone push, a desktop that says where the person is, and real turns whose "done" is the
// notification.
//   node --experimental-strip-types scripts/notification-seen-once-e2e.ts
import { spawn } from "node:child_process";
import { createServer } from "node:http";

import type { MobilePairingResponse, MobileRedeemResponse } from "../shared/mobile-link.ts";
import { NOTIFY_GRACE_MS, type NotifyLiveFrame } from "../shared/notification.ts";

type Push = { service: string; token: string; message?: { id: string; kind: string; threadId: string } };

async function main(): Promise<boolean> {
  let ok = true;
  const check = (step: string, pass: boolean, detail = "") => { ok &&= pass; console.log(`${pass ? "ok  " : "FAIL"} ${step}${detail ? `: ${detail}` : ""}`); };
  const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));

  const pushes: Push[] = [];
  const relay = createServer((req, res) => {
    let body = "";
    req.on("data", (chunk) => { body += chunk; });
    req.on("end", () => {
      res.setHeader("content-type", "application/json");
      if (req.url === "/v1/push" && req.method === "GET") return res.end(JSON.stringify({ services: ["apns", "fcm"], badges: true, reads: true }));
      if (req.url === "/v1/push" && req.method === "POST") { pushes.push(JSON.parse(body)); return res.end(JSON.stringify({ outcome: "sent" })); }
      res.statusCode = 404; res.end("{}");
    });
  });
  const relayPort = await new Promise<number>((done) => relay.listen(0, "127.0.0.1", () => done((relay.address() as { port: number }).port)));
  const fixture = spawn(process.execPath, ["--experimental-strip-types", "scripts/control-dusk.ts", "launch"], {
    stdio: ["ignore", "pipe", "inherit"], env: { ...process.env, DUSK_PUSH_RELAY: `http://127.0.0.1:${relayPort}` },
  });
  const harness = await new Promise<string>((done, fail) => {
    let text = "";
    fixture.stdout.on("data", (chunk: Buffer) => { text += chunk; const match = /"url":\s*"(http:\/\/127\.0\.0\.1:\d+)"/.exec(text); if (match) done(match[1]!); });
    fixture.once("exit", (code) => fail(new Error(`fixture exited ${code}`)));
  });

  const frames: NotifyLiveFrame[] = [];
  const stream = new AbortController();
  try {
    const owner = (path: string, init: RequestInit = {}) => fetch(`${harness}${path}`, { ...init, headers: { "content-type": "application/json" } });
    void fetch(`${harness}/api/events`, { signal: stream.signal }).then(async (response) => {
      const decoder = new TextDecoder();
      let text = "";
      for await (const chunk of response.body!) {
        text += decoder.decode(chunk as Uint8Array, { stream: true });
        for (let end = text.indexOf("\n\n"); end >= 0; end = text.indexOf("\n\n")) {
          const data = text.slice(0, end).split("\n").find((line) => line.startsWith("data: "));
          text = text.slice(end + 2);
          const frame = data ? JSON.parse(data.slice(6)) as { kind?: string } : null;
          if (frame?.kind === "notify") frames.push(frame as NotifyLiveFrame);
        }
      }
    }, () => {});

    const bot = await (await owner("/api/bots", { method: "POST", body: JSON.stringify({ name: "Probe" }) })).json() as { id?: string; bot?: { id: string } };
    const botId = bot.bot?.id ?? bot.id!;
    const pairing = await (await owner("/api/mobile/pairing", { method: "POST", body: JSON.stringify({ companion: [{ url: "http://192.168.1.4:8810", kind: "lan", priority: 30 }] }) })).json() as MobilePairingResponse;
    const phone = await (await owner("/api/mobile/redeem", { method: "POST", body: JSON.stringify({ secret: pairing.payload.grant.secret, attemptId: "e2e-seen-0001", device: { name: "Test iPhone", platform: "ios" } }) })).json() as MobileRedeemResponse;
    const asPhone = (path: string, init: RequestInit = {}) => fetch(`${harness}${path}`, { ...init, headers: { authorization: `Bearer ${phone.token}`, "content-type": "application/json" } });
    const registered = await asPhone("/api/mobile/push", { method: "PUT", body: JSON.stringify({ service: "apns", token: "ab".repeat(32), environment: "production" }) });
    check("a phone pairs and registers for iPhone push", registered.status === 200, `${registered.status}`);

    let person = "";
    const desk = async (here: boolean, shown?: string[]) => {
      const answer = await owner("/api/mobile/desktop", { method: "PUT", body: JSON.stringify({ client: "e2e-desk-0001", here, ...(shown ? { shown } : {}) }) });
      person = (await answer.json() as { person?: string }).person ?? person;
      return answer.status;
    };
    const turn = async (text: string) => {
      const before = frames.length;
      const sent = await owner(`/api/bots/${botId}/messages`, { method: "POST", body: JSON.stringify({ text }) });
      if (!sent.ok) throw new Error(`send answered ${sent.status}: ${await sent.text()}`);
      for (let waited = 0; frames.length === before && waited < 30_000; waited += 100) await pause(100);
      return frames[before];
    };
    const alerts = () => pushes.filter((one) => one.message?.kind === "done");

    const first = await turn("hello");
    check("a finished turn sends a notify frame with no phones while the phone app is closed", Boolean(first) && first!.phones === undefined, JSON.stringify(first && { kind: first.notification.kind, phones: first.phones }));
    await pause(NOTIFY_GRACE_MS + 1_000);
    check("nobody at a desktop: the phone is pushed after the grace", alerts().map((one) => one.message!.id).includes(first!.notification.id));

    check("only the owner's desktop says where the person is (a phone is refused)", (await asPhone("/api/mobile/desktop", { method: "PUT", body: JSON.stringify({ client: "e2e-desk-0001", here: true }) })).status === 403);
    check("the desktop says the person is here", await desk(true) === 200);
    const second = await turn("again");
    check("the desktop says it put the notification in front of them", await desk(true, [second!.notification.id]) === 200);
    await pause(NOTIFY_GRACE_MS * 2);
    check("seen on the desktop where the person is: the phone stays quiet", !alerts().some((one) => one.message!.id === second!.notification.id), `${alerts().length} done pushes`);
    await desk(false);
    await pause(500);
    check("the person leaves that computer with it unread: the phone gets it then", alerts().some((one) => one.message!.id === second!.notification.id));

    const read = await owner(`/api/bots/${botId}/read`, { method: "POST", body: JSON.stringify({ threadId: second!.notification.threadId }) });
    await pause(500);
    const reads = pushes.filter((one) => one.message?.kind === "read");
    check("read on the desktop: the iPhone gets a read for that conversation", read.ok && reads.some((one) => one.message!.threadId === second!.notification.threadId), JSON.stringify(reads.map((one) => one.message)));

    await desk(true);
    const third = await turn("once more");
    await desk(true, [third!.notification.id]);
    await owner(`/api/bots/${botId}/read`, { method: "POST", body: JSON.stringify({ threadId: third!.notification.threadId }) });
    await desk(false);
    await pause(NOTIFY_GRACE_MS + 1_000);
    check("held for the desktop and read there: it never reaches the phone", !alerts().some((one) => one.message!.id === third!.notification.id));

    await asPhone("/api/mobile/presence", { method: "PUT", body: JSON.stringify({ away: false, threadId: null }) });
    const open = await turn("phone open elsewhere");
    check("the phone app open on another screen: the notify frame says this desktop's person's phone is open", open?.phones?.[person] === "open", JSON.stringify(open?.phones));
    await asPhone("/api/mobile/presence", { method: "PUT", body: JSON.stringify({ away: false, threadId: open!.notification.threadId }) });
    const viewing = await turn("phone on this chat");
    check("the phone app on that conversation: the notify frame says viewing", viewing?.phones?.[person] === "viewing", JSON.stringify(viewing?.phones));
  } finally {
    stream.abort();
    fixture.kill("SIGINT");
    relay.close();
  }
  return ok;
}

void main().then((ok) => process.exit(ok ? 0 : 1), (error) => { console.error(error); process.exit(1); });
