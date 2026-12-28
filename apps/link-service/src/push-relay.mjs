// phone push for workspaces that hold no APNs or FCM keys of their own. the phone app's keys live here, once, instead of
// on every person's computer and server.
//
// what it sees: the device token, apns or fcm, the bot's name, the ids a tap opens (notification, bot, thread, room,
// ask) and the app icon's count. never a title, a message or anything a person wrote in the clear: a push's preview
// line comes sealed to a key only that phone holds. it keeps nothing and logs no token. a Live Activity push carries
// only a fixed vocabulary (phase, step kind, counts, times) and, for the end, the reply's first line sealed the same way.
import { createHash, createPrivateKey, sign } from "node:crypto";
import { readFileSync } from "node:fs";
import { connect, constants } from "node:http2";

const SERVICES = new Set(["apns", "fcm"]);
const TOKEN = /^[\w:.-]{8,4096}$/;
const ID = /^[\w:.-]{1,128}$/;
const KIND = /^[a-z][a-z0-9_-]{0,31}$/;
const PER_TOKEN_PER_MINUTE = 60;
const PER_IP_PER_MINUTE = 600;
/** one APNs or FCM request; under the workspace's own wait (server/mobile/push.ts RELAY_TIMEOUT_MS) even tried twice */
export const SERVICE_TIMEOUT_MS = 6_000;
const PREVIEW = /^[A-Za-z0-9_-]{80,2000}$/;
const IDS = /^[\w:.-]{1,128}(?:,[\w:.-]{1,128}){0,19}$/;
/**
 * "refused": a push the service turned down for a reason sending it again will not fix (the relay's keys or topic, the
 * payload, a token from another sender), so the workspace does not retry it. its registration is kept
 */
const APNS_REFUSED = new Set([400, 403, 413]);
const FCM_REFUSED = new Set(["SENDER_ID_MISMATCH", "THIRD_PARTY_AUTH_ERROR", "INVALID_ARGUMENT"]);
const codeOf = (error) => { const code = error?.code ?? error?.cause?.code; return typeof code === "string" && /^[A-Z0-9_]{1,64}$/.test(code) ? code : "error"; };

function jwt(header, claims, key) {
  const input = [header, claims].map((part) => Buffer.from(JSON.stringify(part)).toString("base64url")).join(".");
  return `${input}.${sign("sha256", Buffer.from(input), { key, dsaEncoding: "ieee-p1363" }).toString("base64url")}`;
}

const cleanName = (value) => typeof value === "string" ? [...value].filter((char) => char.charCodeAt(0) >= 32 && char.charCodeAt(0) !== 127).join("").trim().slice(0, 80) : "";
const optionalId = (value) => value === undefined || (typeof value === "string" && ID.test(value));

/** the message a workspace asks to push, or null; the bot's name is cut to what a lock screen shows */
export function pushMessage(value) {
  if (!value || typeof value !== "object") return null;
  const { id, kind, botId, threadId, environmentId, groupId, requestId, sealed, badge, ids } = value;
  if (![id, botId, threadId].every((one) => typeof one === "string" && ID.test(one)) || typeof kind !== "string" || !KIND.test(kind)) return null;
  if (!optionalId(environmentId) || !optionalId(groupId) || !optionalId(requestId)) return null;
  if (sealed !== undefined && (typeof sealed !== "string" || !PREVIEW.test(sealed))) return null;
  if (badge !== undefined && !(Number.isSafeInteger(badge) && badge >= 0 && badge <= 9999)) return null;
  if (ids !== undefined && (typeof ids !== "string" || !IDS.test(ids))) return null;
  const botName = cleanName(value.botName);
  if (!botName) return null;
  return {
    id, kind, botId, botName, threadId, ...(environmentId !== undefined ? { environmentId } : {}),
    ...(groupId !== undefined ? { groupId } : {}), ...(requestId !== undefined ? { requestId } : {}),
    ...(sealed !== undefined ? { sealed } : {}), ...(badge !== undefined ? { badge } : {}), ...(ids !== undefined ? { ids } : {}),
  };
}

const idsOf = ({ botName: _name, badge: _badge, ...ids }) => ids;

/** an iPhone's app icon count and nothing else, sent when a read elsewhere changes it; its ids are placeholders */
export const BADGE_KIND = "badge";

/** a conversation read up to `id`: data only to an Android app that draws its own, a background push to an iPhone */
export const READ_KIND = "read";

/** the iPhone's background push for a read: the app wakes, shows nothing, and removes the notifications it names (`ids`);
 * Apple wants no badge in one */
export function readBody(message) {
  return { aps: { "content-available": 1 }, dusk: idsOf(message) };
}

/** the APNs alert: stacked under its conversation, opened by the app's extension (mutable-content) to show the preview */
export function alertBody(message) {
  if (message.kind === BADGE_KIND) return { aps: { badge: message.badge } };
  const category = pushCategory(message);
  return {
    aps: {
      alert: { title: message.botName, body: "New message" }, sound: "default", "thread-id": message.threadId, "mutable-content": 1,
      ...(message.badge !== undefined ? { badge: message.badge } : {}), ...(category ? { category } : {}),
    },
    dusk: idsOf(message),
  };
}

/** the FCM message: data only for an app that draws its own (Android hands it over while the app is closed), else the
 * system-drawn notification an older app needs */
export function fcmBody(token, message, draws) {
  if (draws) {
    return {
      // FCM deprioritizes an app whose high priority messages show nothing, and a read only takes a notification away
      token, android: { priority: message.kind === "read" ? "normal" : "high", ttl: "2419200s" },
      data: { dusk: "1", ...idsOf(message), botName: message.botName, ...(message.badge !== undefined ? { badge: String(message.badge) } : {}) },
    };
  }
  return { token, notification: { title: message.botName, body: "New message" }, data: idsOf(message), android: { priority: "high", notification: { channel_id: "messages", tag: message.threadId } } };
}

const REPLY_KINDS = new Set(["done", "mention", "brief", "wait", "delegation-settled"]);

/** the notification's buttons, as the app registers them */
export function pushCategory({ kind, requestId, groupId }) {
  if (kind === "approval") return requestId ? "dusk.approval" : undefined;
  if (kind === "question") return "dusk.question";
  if (REPLY_KINDS.has(kind) && !groupId) return "dusk.message";
  return undefined;
}

const PHASES = new Set(["working", "needs-you", "done", "stopped"]);
const STEPS = new Set(["write", "edit", "command", "web", "read", "fetch", "search", "tool"]);
const EVENTS = new Set(["update", "end", "start"]);
const SEALED = /^[A-Za-z0-9_-]{80,700}$/;
const COLOR = /^[a-z]{1,16}$/;
const BODY = /^[a-z]{1,16}$/;
const seconds = (value) => Number.isSafeInteger(value) && value > 1_500_000_000 && value < 10_000_000_000;

/** a Live Activity push a workspace asks for, or null: only the fields and values the phone's widget knows */
export function activityMessage(value) {
  if (!value || typeof value !== "object" || !EVENTS.has(value.event) || !seconds(value.timestamp) || (value.priority !== 5 && value.priority !== 10)) return null;
  const s = value.state;
  if (!s || typeof s !== "object" || !PHASES.has(s.phase) || !seconds(s.startedAt) || !Number.isSafeInteger(s.steps) || s.steps < 0 || s.steps > 100_000) return null;
  if (s.step !== undefined && !STEPS.has(s.step)) return null;
  if (s.sealed !== undefined && (typeof s.sealed !== "string" || !SEALED.test(s.sealed))) return null;
  if (s.ask !== undefined && (!s.ask || (s.ask.kind !== "approve" && s.ask.kind !== "answer") || typeof s.ask.requestId !== "string" || !ID.test(s.ask.requestId))) return null;
  const state = {
    phase: s.phase, steps: s.steps, startedAt: s.startedAt, ...(s.step ? { step: s.step } : {}),
    ...(s.ask ? { ask: { kind: s.ask.kind, requestId: s.ask.requestId } } : {}), ...(s.sealed ? { sealed: s.sealed } : {}),
  };
  const out = { event: value.event, state, timestamp: value.timestamp, priority: value.priority };
  if (value.threadId !== undefined) {
    if (typeof value.threadId !== "string" || !ID.test(value.threadId)) return null;
    out.threadId = value.threadId;
  }
  if (value.event === "end" && value.dismissAt !== undefined) {
    if (!seconds(value.dismissAt)) return null;
    out.dismissAt = value.dismissAt;
  }
  if (value.event === "start") {
    const a = value.attributes;
    if (!a || typeof a !== "object" || ![a.botId, a.threadId].every((one) => typeof one === "string" && ID.test(one)) || !optionalId(a.groupId)) return null;
    if (typeof a.color !== "string" || !COLOR.test(a.color) || typeof a.body !== "string" || !BODY.test(a.body)) return null;
    const botName = cleanName(a.botName);
    if (!botName) return null;
    out.attributes = { botId: a.botId, botName, threadId: a.threadId, ...(a.groupId !== undefined ? { groupId: a.groupId } : {}), color: a.color, body: a.body };
  }
  return out;
}

/** the APNs body of a checked activity push */
export function activityBody(push) {
  return {
    aps: {
      timestamp: push.timestamp, event: push.event, "content-state": push.state,
      ...(push.event === "end" && push.dismissAt ? { "dismissal-date": push.dismissAt } : {}),
      ...(push.event === "start" && push.attributes ? {
        "attributes-type": "DuskTurnAttributes", attributes: push.attributes, alert: { title: push.attributes.botName, body: "Waiting for you" },
      } : {}),
    },
  };
}

/** the data-only FCM body of a checked Android Live Update push */
export function fcmActivityBody(token, push) {
  const data = {
    dusk_activity: "1",
    event: push.event,
    phase: push.state.phase,
    steps: String(push.state.steps),
    startedAt: String(push.state.startedAt),
    timestamp: String(push.timestamp),
  };
  const threadId = push.threadId ?? push.attributes?.threadId;
  if (threadId) data.threadId = threadId;
  if (push.state.step) data.step = push.state.step;
  if (push.state.ask) {
    data.askKind = push.state.ask.kind;
    data.requestId = push.state.ask.requestId;
  }
  if (push.state.sealed) data.sealed = push.state.sealed;
  if (push.dismissAt !== undefined) data.dismissAt = String(push.dismissAt);
  if (push.attributes) {
    data.botId = push.attributes.botId;
    data.botName = push.attributes.botName;
    if (push.attributes.groupId) data.groupId = push.attributes.groupId;
    data.color = push.attributes.color;
    data.body = push.attributes.body;
  }
  return { token, data, android: { priority: push.priority === 10 ? "high" : "normal", ttl: "300s" } };
}

/** a retry of one message (a timeout, a dropped connection) replaces itself on the phone instead of showing twice, and a
 * read takes away exactly the ones it names (the app matches this or the message's own id); APNs takes 64 bytes */
export function apnsCollapseId(id) {
  return id.length <= 64 ? id : createHash("sha256").update(id).digest("hex");
}

export function createPushRelay({ env = process.env, now = Date.now, fetch: fetchImpl = fetch, http2Connect = connect, readFile = readFileSync, log = () => {}, serviceTimeoutMs = SERVICE_TIMEOUT_MS } = {}) {
  const services = [];
  let apns, fcm;
  const { DUSK_APNS_KEY_FILE: keyFile, DUSK_APNS_KEY_ID: keyId, DUSK_APNS_TEAM_ID: teamId, DUSK_APNS_TOPIC: topic } = env;
  if (keyFile || keyId || teamId || topic) {
    try {
      if (!keyFile || !keyId || !teamId || !topic) throw new Error("incomplete");
      const key = createPrivateKey(readFile(keyFile));
      if (key.asymmetricKeyType !== "ec" || key.asymmetricKeyDetails?.namedCurve !== "prime256v1") throw new Error("invalid key");
      apns = { key, keyId, teamId, topic };
      services.push("apns");
    } catch {
      log("push relay: could not load APNs credentials; APNs is off");
    }
  }
  if (env.DUSK_FCM_SERVICE_ACCOUNT_FILE) {
    try {
      const account = JSON.parse(readFile(env.DUSK_FCM_SERVICE_ACCOUNT_FILE).toString());
      if (![account.project_id, account.client_email, account.private_key, account.token_uri].every((one) => typeof one === "string" && one)) throw new Error("invalid account");
      const key = createPrivateKey(account.private_key);
      if (key.asymmetricKeyType !== "rsa") throw new Error("invalid key");
      fcm = { key, projectId: account.project_id, email: account.client_email, tokenUri: account.token_uri };
      services.push("fcm");
    } catch {
      log("push relay: could not load FCM credentials; FCM is off");
    }
  }

  let providerToken;
  const sessions = new Map();
  function apnsSession(origin) {
    const known = sessions.get(origin);
    if (known && !known.closed && !known.destroyed) return known;
    const session = http2Connect(origin);
    sessions.set(origin, session);
    const discard = () => { if (sessions.get(origin) === session) sessions.delete(origin); };
    session.on("error", () => { discard(); session.destroy(); });
    session.on("close", discard);
    session.on("goaway", () => { discard(); session.close(); });
    session.unref();
    return session;
  }

  /** { outcome, why }: why it failed or was refused, in the service's own codes (never the device token) */
  function sendApns(token, environment, headers, payload, again = true) {
    if (!providerToken || now() - providerToken.createdAt >= 50 * 60_000) {
      providerToken = { value: jwt({ alg: "ES256", kid: apns.keyId }, { iss: apns.teamId, iat: Math.floor(now() / 1000) }, apns.key), createdAt: now() };
    }
    const origin = env.DUSK_APNS_HOST ?? (environment === "sandbox" ? "https://api.sandbox.push.apple.com" : "https://api.push.apple.com");
    const session = apnsSession(origin);
    return new Promise((resolve) => {
      const request = session.request({
        ":method": "POST", ":path": `/3/device/${token}`, authorization: `bearer ${providerToken.value}`, ...headers,
      });
      let status = 0, body = "", settled = false;
      const finish = (outcome, why) => { if (settled) return; settled = true; clearTimeout(timer); resolve({ outcome, ...(why ? { why } : {}) }); };
      const onceMore = () => { settled = true; clearTimeout(timer); resolve(sendApns(token, environment, headers, payload, false)); };
      // a push that got no answer before its connection went (this one's timeout or another push's, which takes every
      // push on that connection with it) is tried once more on a new one
      const unanswered = (why) => { if (settled) return; if (!status && again) onceMore(); else finish("failed", why); };
      // a connection a NAT or APNs dropped without a word answers nothing, and every push after would wait on it too
      const timer = setTimeout(() => {
        request.close(constants.NGHTTP2_CANCEL);
        if (sessions.get(origin) === session) sessions.delete(origin);
        session.destroy();
        log(`push relay: APNs did not answer in ${serviceTimeoutMs / 1000} s; ${again ? "trying again on a new connection" : "gave up"}`);
        unanswered(`no answer in ${serviceTimeoutMs / 1000} s`);
      }, serviceTimeoutMs);
      request.setEncoding("utf8");
      request.on("response", (headers) => { status = Number(headers[":status"]); });
      request.on("data", (chunk) => { body += chunk; });
      request.on("error", (error) => unanswered(`connection ${codeOf(error)}`));
      request.on("close", () => unanswered("connection closed"));
      request.on("end", () => {
        if (status === 200) return finish("sent");
        if (status === 410) return finish("gone");
        let reason;
        try { reason = JSON.parse(body).reason; } catch {}
        reason = typeof reason === "string" && /^[A-Za-z]{1,64}$/.test(reason) ? reason : undefined;
        const why = `http ${status}${reason ? ` ${reason}` : ""}`;
        if (status === 400 && (reason === "BadDeviceToken" || reason === "DeviceTokenNotForTopic")) return finish("gone", why);
        if (status === 403 && reason === "ExpiredProviderToken") { providerToken = undefined; return finish("failed", why); }
        finish(APNS_REFUSED.has(status) ? "refused" : "failed", why);
      });
      request.end(JSON.stringify(payload));
    });
  }

  function sendAlert(token, environment, message) {
    if (message.kind === READ_KIND) return sendApns(token, environment, { "apns-topic": apns.topic, "apns-push-type": "background", "apns-priority": "5" }, readBody(message));
    return sendApns(token, environment, { "apns-topic": apns.topic, "apns-push-type": "alert", "apns-priority": message.kind === BADGE_KIND ? "5" : "10", "apns-collapse-id": apnsCollapseId(message.id) }, alertBody(message));
  }

  function sendActivity(token, environment, activity) {
    return sendApns(token, environment, { "apns-topic": `${apns.topic}.push-type.liveactivity`, "apns-push-type": "liveactivity", "apns-priority": String(activity.priority) }, activityBody(activity));
  }

  let accessToken, exchange;
  async function fcmToken() {
    if (accessToken && now() < accessToken.expiresAt - 5 * 60_000) return accessToken.value;
    exchange ??= (async () => {
      const at = now(), iat = Math.floor(at / 1000);
      const assertion = jwt({ alg: "RS256", typ: "JWT" }, { iss: fcm.email, scope: "https://www.googleapis.com/auth/firebase.messaging", aud: fcm.tokenUri, iat, exp: iat + 3600 }, fcm.key);
      const response = await fetchImpl(fcm.tokenUri, {
        method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }), signal: AbortSignal.timeout(serviceTimeoutMs),
      });
      const answer = await response.json().catch(() => null);
      if (!response.ok || typeof answer?.access_token !== "string" || !answer.access_token || !(answer.expires_in > 0)) {
        const code = typeof answer?.error === "string" && /^[a-z_]{1,64}$/.test(answer.error) ? ` ${answer.error}` : "";
        throw new Error(`token exchange http ${response.status}${code}`);
      }
      accessToken = { value: answer.access_token, expiresAt: at + answer.expires_in * 1000 };
      return accessToken.value;
    })().finally(() => { exchange = undefined; });
    return exchange;
  }

  async function sendFcmPayload(payload) {
    let access;
    try { access = await fcmToken(); }
    catch (error) { return { outcome: "failed", why: error?.name === "TimeoutError" ? `token exchange: no answer in ${serviceTimeoutMs / 1000} s` : String(error?.message).startsWith("token exchange http") ? error.message : `token exchange ${codeOf(error)}` }; }
    let response;
    try {
      response = await fetchImpl(`${env.DUSK_FCM_HOST ?? "https://fcm.googleapis.com"}/v1/projects/${encodeURIComponent(fcm.projectId)}/messages:send`, {
        method: "POST", headers: { authorization: `Bearer ${access}`, "content-type": "application/json" },
        body: JSON.stringify({ message: payload }),
        signal: AbortSignal.timeout(serviceTimeoutMs),
      });
    } catch (error) {
      return { outcome: "failed", why: error?.name === "TimeoutError" ? `no answer in ${serviceTimeoutMs / 1000} s` : `connection ${codeOf(error)}` };
    }
    if (response.status === 200) return { outcome: "sent" };
    const error = (await response.json().catch(() => null))?.error;
    const errorCode = (Array.isArray(error?.details) ? error.details : []).map((detail) => detail?.errorCode).find((code) => typeof code === "string" && /^[A-Z_]{1,64}$/.test(code));
    const kind = errorCode ?? (typeof error?.status === "string" && /^[A-Z_]{1,64}$/.test(error.status) ? error.status : undefined);
    const why = `http ${response.status}${kind ? ` ${kind}` : ""}`;
    if (response.status === 404 || errorCode === "UNREGISTERED") return { outcome: "gone", why };
    if (response.status === 400 && error?.status === "INVALID_ARGUMENT" && /registration[\s_-]*token/i.test(String(error.message ?? ""))) return { outcome: "gone", why };
    if (response.status === 401 && !errorCode) { accessToken = undefined; return { outcome: "failed", why }; }
    if (FCM_REFUSED.has(errorCode) || (response.status === 400 && error?.status === "INVALID_ARGUMENT")) return { outcome: "refused", why };
    return { outcome: "failed", why };
  }

  function sendFcm(token, message, draws) {
    return sendFcmPayload(fcmBody(token, message, draws));
  }

  function sendFcmActivity(token, activity) {
    return sendFcmPayload(fcmActivityBody(token, activity));
  }

  const recent = new Map();
  function allowed(key, limit) {
    const since = now() - 60_000;
    const list = (recent.get(key) ?? []).filter((at) => at > since);
    if (list.length >= limit) { recent.set(key, list); return false; }
    list.push(now());
    recent.set(key, list);
    if (recent.size > 50_000) for (const [one, times] of recent) if (!times.some((at) => at > since)) recent.delete(one);
    return true;
  }

  return {
    services,
    /** GET /v1/push says which services it delivers, `badges`: it sends a badge-only push, and `reads`: it sends an
     * iPhone a read as a background push, never an alert; POST /v1/push {service,
     * token, environment?, draws?, message | activity} sends one (an activity and a badge are APNs only; `draws`: FCM to
     * an app that draws its own notification) */
    async route(req, res, { method, readJson, send, fail, ip }) {
      if (method === "GET") return send(res, 200, { services, badges: true, reads: true, fcmActivity: true });
      if (method !== "POST") return fail(res, 405, "method not allowed");
      const body = await readJson(req, 16_384);
      const service = SERVICES.has(body?.service) ? body.service : null;
      const token = typeof body?.token === "string" && TOKEN.test(body.token) ? body.token : null;
      const environment = body?.environment === "sandbox" ? "sandbox" : "production";
      const draws = service === "fcm" && body?.draws === true;
      const activity = body?.activity !== undefined && (service === "apns" || service === "fcm") ? activityMessage(body.activity) : null;
      const message = activity ? null : pushMessage(body?.message);
      if (!service || !token || (!message && !activity)) return fail(res, 400, "service, token and message are required", "invalid");
      if (message?.kind === BADGE_KIND && (service !== "apns" || message.badge === undefined)) return fail(res, 400, "a badge push is APNs only and carries its count", "invalid");
      if (message?.kind === READ_KIND && service === "fcm" && !draws) return fail(res, 400, "a read goes only to an Android app that draws its own notifications", "invalid");
      if (!services.includes(service)) return fail(res, 503, `this relay has no ${service === "apns" ? "APNs" : "FCM"} keys`, "not_configured");
      if (!allowed(`ip:${ip}`, PER_IP_PER_MINUTE) || !allowed(`token:${token}`, PER_TOKEN_PER_MINUTE)) return fail(res, 429, "too many pushes", "rate_limited");
      let answer;
      try {
        answer = activity
          ? (service === "fcm" ? await sendFcmActivity(token, activity) : await sendActivity(token, environment, activity))
          : service === "apns" ? await sendAlert(token, environment, message) : await sendFcm(token, message, draws);
      }
      catch (error) { answer = { outcome: "failed", why: codeOf(error) }; }
      const name = service === "apns" ? "APNs" : "FCM";
      if (answer.outcome === "failed") log(`push relay: an ${name} push failed (${answer.why})`);
      if (answer.outcome === "refused") log(`push relay: ${name} refused a push (${answer.why}); trying it again would not help`);
      return send(res, 200, { outcome: answer.outcome });
    },
  };
}
