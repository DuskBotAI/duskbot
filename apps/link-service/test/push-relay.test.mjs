import { generateKeyPairSync } from "node:crypto";
import { EventEmitter } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { createLinkService } from "../src/app.mjs";
import { activityMessage, apnsCollapseId, createPushRelay, pushCategory, pushMessage } from "../src/push-relay.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
const rsa = generateKeyPairSync("rsa", { modulusLength: 2048 });
const ec = generateKeyPairSync("ec", { namedCurve: "prime256v1" });
const files = {
  "/keys/account.json": JSON.stringify({ project_id: "fixture-project", client_email: "push@fixture.example", token_uri: "https://oauth.example/token", private_key: rsa.privateKey.export({ format: "pem", type: "pkcs8" }).toString() }),
  "/keys/apns.p8": ec.privateKey.export({ format: "pem", type: "pkcs8" }),
};
const readFile = (path) => { if (!(path in files)) throw new Error("missing"); return files[path]; };
const message = { id: "n1", kind: "mention", botId: "b1", botName: "Nova", threadId: "t1", title: "should not travel" };
let server, base, dir, calls, fcmStatus;

function fakeFetch() {
  return async (url, init) => {
    calls.push({ url: String(url), body: init?.body });
    if (String(url) === "https://oauth.example/token") return new Response(JSON.stringify({ access_token: "access", expires_in: 3600 }), { status: 200 });
    return new Response(JSON.stringify(fcmStatus === 404 ? { error: { status: "NOT_FOUND" } } : {}), { status: fcmStatus });
  };
}

async function start(push) {
  const service = createLinkService({ base: "http://link.test", dataDir: dir, scriptPath: join(root, "install.sh"), agentPath: join(root, "agent.mjs"), trustProxy: false, push });
  server = createServer((req, res) => void service.handler(req, res));
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  base = `http://127.0.0.1:${server.address().port}`;
}
const post = (body) => fetch(`${base}/v1/push`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

beforeEach(() => { dir = mkdtempSync(join(tmpdir(), "omb-push-relay-")); calls = []; fcmStatus = 200; });
afterEach(async () => { if (server) await new Promise((resolve) => server.close(resolve)); server = undefined; rmSync(dir, { recursive: true, force: true }); });

describe("push relay", () => {
  it("says which services it delivers and refuses one it has no keys for", async () => {
    await start(createPushRelay({ env: {}, fetch: fakeFetch(), readFile }));
    expect(await (await fetch(`${base}/v1/push`)).json()).toEqual({ services: [], badges: true, reads: true, fcmActivity: true });
    const answer = await post({ service: "fcm", token: "fixture-token", message });
    expect(answer.status).toBe(503);
    expect((await answer.json()).code).toBe("not_configured");
  });

  it("sends an FCM push with the bot's name and ids only, and reports a dead token", async () => {
    await start(createPushRelay({ env: { DUSK_FCM_SERVICE_ACCOUNT_FILE: "/keys/account.json", DUSK_FCM_HOST: "https://fcm.example" }, fetch: fakeFetch(), readFile }));
    expect(await (await post({ service: "fcm", token: "fixture-token", message })).json()).toEqual({ outcome: "sent" });
    const sent = calls.find((one) => one.url.startsWith("https://fcm.example"));
    expect(sent.url).toBe("https://fcm.example/v1/projects/fixture-project/messages:send");
    expect(JSON.parse(sent.body).message).toEqual({
      token: "fixture-token", notification: { title: "Nova", body: "New message" },
      data: { id: "n1", kind: "mention", botId: "b1", threadId: "t1" }, android: { priority: "high", notification: { channel_id: "messages", tag: "t1" } },
    });
    expect(sent.body).not.toContain("should not travel");
    fcmStatus = 404;
    expect(await (await post({ service: "fcm", token: "fixture-token", message })).json()).toEqual({ outcome: "gone" });
  });

  it("sends data only to an app that draws its own notification, with its sealed preview and count", async () => {
    await start(createPushRelay({ env: { DUSK_FCM_SERVICE_ACCOUNT_FILE: "/keys/account.json", DUSK_FCM_HOST: "https://fcm.example" }, fetch: fakeFetch(), readFile }));
    const sealed = "s".repeat(120);
    expect(await (await post({ service: "fcm", token: "fixture-token", draws: true, message: { ...message, environmentId: "env-cloud", sealed, badge: 4 } })).json()).toEqual({ outcome: "sent" });
    const sent = JSON.parse(calls.find((one) => one.url.startsWith("https://fcm.example")).body).message;
    expect(sent).toEqual({
      token: "fixture-token", android: { priority: "high", ttl: "2419200s" },
      data: { dusk: "1", id: "n1", kind: "mention", botId: "b1", threadId: "t1", environmentId: "env-cloud", sealed, botName: "Nova", badge: "4" },
    });
    expect(await (await post({ service: "fcm", token: "fixture-token", draws: true, message: { ...message, kind: "read" } })).json()).toEqual({ outcome: "sent" });
    expect(JSON.parse(calls.filter((one) => one.url.startsWith("https://fcm.example")).at(-1).body).message.android).toEqual({ priority: "normal", ttl: "2419200s" });
    expect((await post({ service: "fcm", token: "fixture-token", message: { ...message, sealed: "not sealed!" } })).status).toBe(400);
    expect((await post({ service: "fcm", token: "fixture-token", message: { ...message, badge: -1 } })).status).toBe(400);
    expect((await post({ service: "fcm", token: "fixture-token", message: { ...message, environmentId: "bad/place" } })).status).toBe(400);
  });

  it("sends an APNs alert to the sandbox when asked", async () => {
    const requests = [];
    const http2Connect = (origin) => {
      const session = Object.assign(new EventEmitter(), { closed: false, destroyed: false, unref() {}, close() {}, destroy() {} });
      session.request = (headers) => {
        const stream = Object.assign(new EventEmitter(), { setEncoding() {}, close() {} });
        stream.end = (body) => { requests.push({ origin, headers, body: JSON.parse(body) }); queueMicrotask(() => { stream.emit("response", { ":status": 200 }); stream.emit("end"); }); };
        return stream;
      };
      return session;
    };
    await start(createPushRelay({ env: { DUSK_APNS_KEY_FILE: "/keys/apns.p8", DUSK_APNS_KEY_ID: "key", DUSK_APNS_TEAM_ID: "team", DUSK_APNS_TOPIC: "com.example.omb" }, http2Connect, readFile }));
    expect(await (await post({ service: "apns", token: "abcdef0123456789", environment: "sandbox", message })).json()).toEqual({ outcome: "sent" });
    expect(requests[0].origin).toBe("https://api.sandbox.push.apple.com");
    expect(requests[0].headers[":path"]).toBe("/3/device/abcdef0123456789");
    expect(requests[0].headers["apns-topic"]).toBe("com.example.omb");
    // a retry of the same message (a timeout, a dropped connection) replaces the first on the phone, never shows twice
    expect(requests[0].headers["apns-collapse-id"]).toBe("n1");
    expect(requests[0].body).toEqual({
      aps: { alert: { title: "Nova", body: "New message" }, sound: "default", "thread-id": "t1", "mutable-content": 1, category: "dusk.message" },
      dusk: { id: "n1", kind: "mention", botId: "b1", threadId: "t1" },
    });
  });

  it("sends an iPhone its icon's count alone, with no alert, at the low priority, and refuses one for FCM or with no count", async () => {
    const requests = [];
    const http2Connect = (origin) => {
      const session = Object.assign(new EventEmitter(), { closed: false, destroyed: false, unref() {}, close() {}, destroy() {} });
      session.request = (headers) => {
        const stream = Object.assign(new EventEmitter(), { setEncoding() {}, close() {} });
        stream.end = (body) => { requests.push({ origin, headers, body: JSON.parse(body) }); queueMicrotask(() => { stream.emit("response", { ":status": 200 }); stream.emit("end"); }); };
        return stream;
      };
      return session;
    };
    await start(createPushRelay({ env: { DUSK_APNS_KEY_FILE: "/keys/apns.p8", DUSK_APNS_KEY_ID: "key", DUSK_APNS_TEAM_ID: "team", DUSK_APNS_TOPIC: "com.example.omb" }, http2Connect, readFile }));
    const badge = { id: "badge", kind: "badge", botId: "badge", botName: "dusk bot", threadId: "badge", badge: 0 };
    expect(await (await post({ service: "apns", token: "abcdef0123456789", message: badge })).json()).toEqual({ outcome: "sent" });
    expect(requests[0].headers["apns-push-type"]).toBe("alert");
    expect(requests[0].headers["apns-priority"]).toBe("5");
    expect(requests[0].body).toEqual({ aps: { badge: 0 } });
    expect((await post({ service: "fcm", token: "fixture-token", message: badge })).status).toBe(400);
    const { badge: _count, ...noCount } = badge;
    expect((await post({ service: "apns", token: "abcdef0123456789", message: noCount })).status).toBe(400);
    expect(requests).toHaveLength(1);
  });

  it("sends an iPhone a read as a background push that shows nothing, and an Android read only to an app that draws its own", async () => {
    const requests = [];
    const http2Connect = (origin) => {
      const session = Object.assign(new EventEmitter(), { closed: false, destroyed: false, unref() {}, close() {}, destroy() {} });
      session.request = (headers) => {
        const stream = Object.assign(new EventEmitter(), { setEncoding() {}, close() {} });
        stream.end = (body) => { requests.push({ origin, headers, body: JSON.parse(body) }); queueMicrotask(() => { stream.emit("response", { ":status": 200 }); stream.emit("end"); }); };
        return stream;
      };
      return session;
    };
    await start(createPushRelay({ env: { DUSK_APNS_KEY_FILE: "/keys/apns.p8", DUSK_APNS_KEY_ID: "key", DUSK_APNS_TEAM_ID: "team", DUSK_APNS_TOPIC: "com.example.omb", DUSK_FCM_SERVICE_ACCOUNT_FILE: "/keys/account.json" }, http2Connect, readFile, fetch: fakeFetch() }));
    const read = { ...message, kind: "read", badge: 1, ids: "n0,n1" };
    expect(await (await post({ service: "apns", token: "abcdef0123456789", message: read })).json()).toEqual({ outcome: "sent" });
    expect(requests[0].headers).toMatchObject({ "apns-push-type": "background", "apns-priority": "5", "apns-topic": "com.example.omb" });
    expect(requests[0].headers["apns-collapse-id"]).toBeUndefined();
    expect(requests[0].body).toEqual({ aps: { "content-available": 1 }, dusk: { id: "n1", kind: "read", botId: "b1", threadId: "t1", ids: "n0,n1" } });
    expect((await post({ service: "apns", token: "abcdef0123456789", message: { ...read, ids: "n0,bad id" } })).status).toBe(400);
    expect((await post({ service: "fcm", token: "fixture-token", message: read })).status).toBe(400);
    expect(await (await post({ service: "fcm", token: "fixture-token", draws: true, message: read })).json()).toEqual({ outcome: "sent" });
  });

  it("drops an APNs connection that stopped answering and sends on a new one, so later pushes do not wait on it", async () => {
    const sessions = [];
    const http2Connect = () => {
      const session = Object.assign(new EventEmitter(), { closed: false, destroyed: false, unref() {}, close() {}, destroy() { session.destroyed = true; } });
      const answers = sessions.length > 0;
      session.request = () => {
        const stream = Object.assign(new EventEmitter(), { setEncoding() {}, close() {} });
        stream.end = () => { if (answers) queueMicrotask(() => { stream.emit("response", { ":status": 200 }); stream.emit("end"); }); };
        return stream;
      };
      sessions.push(session);
      return session;
    };
    const relay = createPushRelay({ env: { DUSK_APNS_KEY_FILE: "/keys/apns.p8", DUSK_APNS_KEY_ID: "key", DUSK_APNS_TEAM_ID: "team", DUSK_APNS_TOPIC: "com.example.omb" }, http2Connect, readFile, serviceTimeoutMs: 50 });
    await start(relay);
    expect(await (await post({ service: "apns", token: "abcdef0123456789", message })).json()).toEqual({ outcome: "sent" });
    expect(sessions).toHaveLength(2);
    expect(sessions[0].destroyed).toBe(true);
    expect(await (await post({ service: "apns", token: "abcdef0123456789", message })).json()).toEqual({ outcome: "sent" });
    expect(sessions).toHaveLength(2);
  });

  it("tries once more a push whose connection another push's timeout dropped, instead of failing it", async () => {
    const sessions = [], collapse = [];
    const http2Connect = () => {
      const streams = [];
      const session = Object.assign(new EventEmitter(), { closed: false, destroyed: false, unref() {}, close() {}, destroy() { session.destroyed = true; for (const stream of streams) stream.emit("close"); } });
      const answers = sessions.length > 0;
      session.request = (headers) => {
        collapse.push(headers["apns-collapse-id"]);
        const stream = Object.assign(new EventEmitter(), { setEncoding() {}, close() {} });
        stream.end = () => { if (answers) queueMicrotask(() => { stream.emit("response", { ":status": 200 }); stream.emit("end"); stream.emit("close"); }); };
        streams.push(stream);
        return stream;
      };
      sessions.push(session);
      return session;
    };
    const lines = [];
    await start(createPushRelay({ env: { DUSK_APNS_KEY_FILE: "/keys/apns.p8", DUSK_APNS_KEY_ID: "key", DUSK_APNS_TEAM_ID: "team", DUSK_APNS_TOPIC: "com.example.omb" }, http2Connect, readFile, serviceTimeoutMs: 200, log: (line) => lines.push(line) }));
    const first = post({ service: "apns", token: "abcdef0123456789", message });
    await new Promise((resolve) => setTimeout(resolve, 100));
    const second = post({ service: "apns", token: "abcdef0123456789", message: { ...message, id: "n2" } });
    expect(await (await first).json()).toEqual({ outcome: "sent" });
    expect(await (await second).json()).toEqual({ outcome: "sent" });
    expect(lines.filter((line) => line.includes("failed"))).toEqual([]);
    // each retry carries its message's own collapse id, so the phone shows each message once
    expect(collapse.filter((id) => id === "n1").length).toBeGreaterThan(1);
    expect(new Set(collapse)).toEqual(new Set(["n1", "n2"]));
  });

  it("says why a push failed, never the device token, and refuses what sending again cannot fix", async () => {
    const lines = [];
    let answer = { status: 503, body: { error: { status: "UNAVAILABLE", message: "fixture-token is busy" } } }, exchange = { status: 200, body: { access_token: "access", expires_in: 3600 } };
    const fetchImpl = async (url) => {
      if (String(url) === "https://oauth.example/token") return Response.json(exchange.body, { status: exchange.status });
      return Response.json(answer.body, { status: answer.status });
    };
    const env = { DUSK_FCM_SERVICE_ACCOUNT_FILE: "/keys/account.json", DUSK_FCM_HOST: "https://fcm.example" };
    await start(createPushRelay({ env, fetch: fetchImpl, readFile, log: (line) => lines.push(line) }));
    expect(await (await post({ service: "fcm", token: "fixture-token", message })).json()).toEqual({ outcome: "failed" });
    answer = { status: 403, body: { error: { status: "PERMISSION_DENIED", details: [{ "@type": "type.googleapis.com/google.firebase.fcm.v1.FcmError", errorCode: "SENDER_ID_MISMATCH" }] } } };
    expect(await (await post({ service: "fcm", token: "fixture-token", message })).json()).toEqual({ outcome: "refused" });
    expect(lines).toEqual([
      "push relay: an FCM push failed (http 503 UNAVAILABLE)",
      "push relay: FCM refused a push (http 403 SENDER_ID_MISMATCH); trying it again would not help",
    ]);
    server.close(); server = undefined;
    lines.length = 0;
    exchange = { status: 400, body: { error: "invalid_grant", error_description: "fixture-token" } };
    await start(createPushRelay({ env, fetch: fetchImpl, readFile, log: (line) => lines.push(line) }));
    expect(await (await post({ service: "fcm", token: "fixture-token", message })).json()).toEqual({ outcome: "failed" });
    expect(lines).toEqual(["push relay: an FCM push failed (token exchange http 400 invalid_grant)"]);
    expect(lines.join("\n")).not.toContain("fixture-token");
  });

  it("refuses an APNs push the relay's own keys cannot send, and says why", async () => {
    const http2Connect = () => {
      const session = Object.assign(new EventEmitter(), { closed: false, destroyed: false, unref() {}, close() {}, destroy() {} });
      session.request = () => {
        const stream = Object.assign(new EventEmitter(), { setEncoding() {}, close() {} });
        stream.end = () => queueMicrotask(() => { stream.emit("response", { ":status": 403 }); stream.emit("data", JSON.stringify({ reason: "InvalidProviderToken" })); stream.emit("end"); stream.emit("close"); });
        return stream;
      };
      return session;
    };
    const lines = [];
    await start(createPushRelay({ env: { DUSK_APNS_KEY_FILE: "/keys/apns.p8", DUSK_APNS_KEY_ID: "key", DUSK_APNS_TEAM_ID: "team", DUSK_APNS_TOPIC: "com.example.omb" }, http2Connect, readFile, log: (line) => lines.push(line) }));
    expect(await (await post({ service: "apns", token: "abcdef0123456789", message })).json()).toEqual({ outcome: "refused" });
    expect(lines).toEqual(["push relay: APNs refused a push (http 403 InvalidProviderToken); trying it again would not help"]);
  });

  it("refuses bad input and limits pushes per device token", async () => {
    await start(createPushRelay({ env: { DUSK_FCM_SERVICE_ACCOUNT_FILE: "/keys/account.json", DUSK_FCM_HOST: "https://fcm.example" }, fetch: fakeFetch(), readFile }));
    expect((await post({ service: "sms", token: "fixture-token", message })).status).toBe(400);
    expect((await post({ service: "fcm", token: "bad token!", message })).status).toBe(400);
    expect((await post({ service: "fcm", token: "fixture-token", message: { ...message, botName: "" } })).status).toBe(400);
    for (let i = 0; i < 60; i++) expect((await post({ service: "fcm", token: "fixture-token", message })).status).toBe(200);
    expect((await post({ service: "fcm", token: "fixture-token", message })).status).toBe(429);
    expect((await post({ service: "fcm", token: "other-token", message })).status).toBe(200);
  });

  it("keeps a collapse id inside APNs' 64 bytes", () => {
    expect(apnsCollapseId("n1")).toBe("n1");
    const long = apnsCollapseId("x".repeat(128));
    expect(long).toHaveLength(64);
    expect(long).toBe(apnsCollapseId("x".repeat(128)));
    expect(long).not.toBe(apnsCollapseId("y".repeat(128)));
  });

  it("cleans the bot's name for a lock screen", () => {
    expect(pushMessage({ ...message, botName: ` ${"N".repeat(100)}\u0007 ` })?.botName).toBe("N".repeat(80));
    expect(pushMessage({ ...message, groupId: "g1" })).toEqual({ id: "n1", kind: "mention", botId: "b1", botName: "Nova", threadId: "t1", groupId: "g1" });
    expect(pushMessage({ ...message, environmentId: "env-cloud" })).toMatchObject({ environmentId: "env-cloud" });
    expect(pushMessage({ ...message, threadId: "a/b" })).toBeNull();
  });

  it("carries an ask's id and picks the buttons a push gets", () => {
    expect(pushMessage({ ...message, kind: "approval", requestId: "req-1" })?.requestId).toBe("req-1");
    expect(pushMessage({ ...message, requestId: "a b" })).toBeNull();
    expect(pushCategory({ kind: "approval", requestId: "r" })).toBe("dusk.approval");
    expect(pushCategory({ kind: "approval" })).toBeUndefined();
    expect(pushCategory({ kind: "question" })).toBe("dusk.question");
    expect(pushCategory({ kind: "done" })).toBe("dusk.message");
    expect(pushCategory({ kind: "done", groupId: "g" })).toBeUndefined();
    expect(pushCategory({ kind: "spend" })).toBeUndefined();
  });

  const at = 1_800_000_000;
  const activity = { event: "update", timestamp: at, priority: 5, state: { phase: "working", step: "web", steps: 3, startedAt: at - 60 } };

  it("passes only the activity fields the widget knows", () => {
    expect(activityMessage(activity)).toEqual(activity);
    expect(activityMessage({ ...activity, state: { ...activity.state, line: "the reply in the clear" } })).toEqual(activity);
    expect(activityMessage({ ...activity, state: { ...activity.state, step: "Searching for my bank login" } })).toBeNull();
    expect(activityMessage({ ...activity, state: { ...activity.state, phase: "anything" } })).toBeNull();
    expect(activityMessage({ ...activity, state: { ...activity.state, sealed: "not sealed text" } })).toBeNull();
    expect(activityMessage({ ...activity, priority: 1 })).toBeNull();
    const start = { ...activity, event: "start", priority: 10, attributes: { botId: "b1", botName: "Nova", threadId: "t1", color: "blue", body: "kit", extra: "dropped" } };
    expect(activityMessage(start)?.attributes).toEqual({ botId: "b1", botName: "Nova", threadId: "t1", color: "blue", body: "kit" });
    expect(activityMessage({ ...start, attributes: { ...start.attributes, botName: "" } })).toBeNull();
  });

  it("sends a Live Activity push on APNs liveactivity and as data-only FCM for Android", async () => {
    const requests = [];
    const http2Connect = () => {
      const session = Object.assign(new EventEmitter(), { closed: false, destroyed: false, unref() {}, close() {}, destroy() {} });
      session.request = (headers) => {
        const stream = Object.assign(new EventEmitter(), { setEncoding() {}, close() {} });
        stream.end = (body) => { requests.push({ headers, body: JSON.parse(body) }); queueMicrotask(() => { stream.emit("response", { ":status": 200 }); stream.emit("end"); }); };
        return stream;
      };
      return session;
    };
    await start(createPushRelay({
      env: { DUSK_APNS_KEY_FILE: "/keys/apns.p8", DUSK_APNS_KEY_ID: "key", DUSK_APNS_TEAM_ID: "team", DUSK_APNS_TOPIC: "com.example.omb", DUSK_FCM_SERVICE_ACCOUNT_FILE: "/keys/account.json", DUSK_FCM_HOST: "https://fcm.example" },
      http2Connect, readFile, fetch: fakeFetch(),
    }));
    const end = { event: "end", threadId: "t1", timestamp: at, dismissAt: at + 240, priority: 10, state: { phase: "done", steps: 3, startedAt: at - 60 } };
    expect(await (await post({ service: "apns", token: "abcdef0123456789", activity: end })).json()).toEqual({ outcome: "sent" });
    expect(requests[0].headers["apns-topic"]).toBe("com.example.omb.push-type.liveactivity");
    expect(requests[0].headers["apns-push-type"]).toBe("liveactivity");
    expect(requests[0].headers["apns-priority"]).toBe("10");
    expect(requests[0].body).toEqual({ aps: { timestamp: at, event: "end", "content-state": end.state, "dismissal-date": at + 240 } });

    expect(await (await post({ service: "fcm", token: "fcm-token-0123456789", activity: end })).json()).toEqual({ outcome: "sent" });
    const fcmSent = JSON.parse(calls.filter((one) => one.url.startsWith("https://fcm.example")).at(-1).body).message;
    expect(fcmSent).toEqual({
      token: "fcm-token-0123456789",
      data: { dusk_activity: "1", event: "end", phase: "done", steps: "3", startedAt: String(at - 60), timestamp: String(at), threadId: "t1", dismissAt: String(at + 240) },
      android: { priority: "high", ttl: "300s" },
    });
  });
});
