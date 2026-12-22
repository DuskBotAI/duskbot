import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  group, levelOf, parseBracketed, parseJournal, parseNginxAccess, parseNginxError, parseProzessor, rank, readContabo, readLocal, readOracle,
  readSeen, signature, trailLine, writeSeen,
} from "./log-doctor.mjs";

describe("scripts/log-doctor.mjs", () => {
  it("one signature for lines that differ only in ids, addresses, numbers and names", () => {
    const same = (a, b) => expect(signature(a)).toBe(signature(b));
    same("vps link: direct path did not connect (connect ENETUNREACH 137.23.38.102:22 - Local (0.0.0.0:61429))",
      "vps link: direct path did not connect (connect ENETUNREACH 137.23.38.102:22 - Local (0.0.0.0:50365))");
    same("http 503 POST /v1/channels/ajkjwohxwl/to-vps", "http 503 POST /v1/channels/x5xbkaf2bh/to-vps");
    same("egress: the home's public address is unknown (timeout); asking again in 30 s", "egress: the home's public address is unknown (timeout); asking again in 45 s");
    same("managed: ALERT delete_refused cloud c6b4a64262b15c15cc92cb100 by reconciler", "managed: ALERT delete_refused cloud ceead4ba35e89a0cfa224fb6f by reconciler");
    same("computer update: Ada could not update yet, the old one is kept", "computer update: X Scraper could not update yet, the old one is kept");
    same("bot 3955ec9c-0473-4f66-a089-6af114313c80 woke at 2a02:c207:2352:3248::1", "bot 11111111-0473-4f66-a089-6af114313c80 woke at 64:ff9b::a93a:d3a0");
    expect(signature("http 502 GET /")).not.toBe(signature("http 503 GET /"));
    expect(signature("local ui: could not answer file (Invalid InterceptionId.)")).toBe("local ui: could not answer file (Invalid InterceptionId.)");
  });

  it("the customer health watch's lines group by signal and event, whatever the cloud and the numbers", () => {
    const same = (a, b) => expect(signature(a)).toBe(signature(b));
    same("health: problem replies /clouds/c6b4a64262b15c15cc92cb100: 47 of 52 replies failed in the last 6 hours (90%), mostly rate limit on their AI account (47, http_429, on api). (their own AI account; not healed)",
      "health: problem replies /clouds/ceead4ba35e89a0cfa224fb6f: 12 of 20 replies failed in the last 6 hours (60%), mostly rate limit on their AI account (12, http_429, on api). (their own AI account; not healed)");
    same("health: heal_failed backups /clouds/c6b4a64262b15c15cc92cb100: backup could not run (unavailable)", "health: heal_failed backups /clouds/ceead4ba35e89a0cfa224fb6f: backup could not run (unavailable)");
    same("health: recovered disk /clouds/c6b4a64262b15c15cc92cb100: disk 71% full (71 of 100 gb).", "health: recovered disk /clouds/ceead4ba35e89a0cfa224fb6f: disk 40% full (80 of 200 gb).");
    expect(signature("health: problem backups /clouds/c1: x")).not.toBe(signature("health: problem disk /clouds/c1: x"));
    expect(levelOf("health: heal_failed backups /clouds/c1: backup could not run (unavailable)")).toBe("error");
    expect(levelOf("health: problem replies /clouds/c1: 47 of 52 replies failed in the last 6 hours")).toBe("error");
  });

  it("errors, warnings and the rest, from the words a line uses", () => {
    expect(levelOf("two places: this computer was not told where the other bots live (fetch failed)")).toBe("error");
    expect(levelOf("vps link: tunnel retrying (the relay closed the stream)")).toBe("warn");
    expect(levelOf("startup: ready 262ms")).toBe("info");
    // no network on this computer is worth a look when it repeats, not an error of ours
    expect(levelOf("two places: My Cloud did not say which bots it has (net::ERR_INTERNET_DISCONNECTED)")).toBe("warn");
    expect(levelOf("home egress: could not link https://x.dusk.bot (getaddrinfo ENOTFOUND x.dusk.bot); trying again quietly")).toBe("warn");
    expect(levelOf("dashboard service listening", "error")).toBe("warn");
  });

  it("reads each log's own format, with its time", () => {
    expect(parseBracketed("[2026-11-13T21:13:45.365Z] two places: x")).toEqual({ at: Date.parse("2026-11-13T21:13:45.365Z"), text: "two places: x" });
    expect(parseProzessor("2026-11-12T04:03:22.644Z ERR persistence: waiting")).toMatchObject({ text: "persistence: waiting", hint: "error" });
    const request = (fields) => `2026-12-11T15:07:00.125Z OUT ${JSON.stringify({ ts: "2026-12-11T15:07:00.124Z", ev: "cloud.req", src: "cloud", cid: "eb7829201d8dfc06", method: "POST", path: "/api/cloud/desktop/pairing", run: "5ad39baf", ...fields })}`;
    expect(parseProzessor(request({ status: 200, ms: 520 }))).toBeNull();
    expect(parseProzessor(request({ status: 503, ms: 12 }))).toMatchObject({ at: Date.parse("2026-12-11T15:07:00.125Z"), text: "trail cloud.req: POST /api/cloud/desktop/pairing answered 503", hint: "error" });
    expect(parseProzessor(request({ status: 200, ms: 5200 })).text).toBe("trail cloud.req: slow POST /api/cloud/desktop/pairing (over 3 s, via ?)");
    expect(parseProzessor('2026-12-11T15:07:00.125Z OUT {"ts":"cut off')).toMatchObject({ text: '{"ts":"cut off' });
    const nginx = parseNginxError('2026/11/14 05:49:55 [error] 994496#994496: *376478 connect() failed (111: Connection refused) while connecting to upstream, client: 1.2.3.4, server: link.apps.siddz.com, request: "GET /v1/tunnels/wd7bya4ia4/to-app?x=1 HTTP/2.0", upstream: "http://127.0.0.1:3101/"');
    expect(nginx.text).toBe("nginx error: connect() failed (111: Connection refused) while connecting to upstream, server: link.apps.siddz.com GET /v1/tunnels/wd7bya4ia4/to-app");
    expect(nginx.at).toBe(Date.parse("2026-11-14T05:49:55Z"));
    const access = parseNginxAccess('172.71.202.8 - - [13/Nov/2026:05:08:37 +0530] "GET /v1/health?x=1 HTTP/2.0" 502 166 "-" "dusk-uptime/2"');
    expect(access).toEqual({ at: Date.parse("2026-11-12T23:38:37Z"), text: "http 502 GET /v1/health (uptime check)", hint: "error" });
    expect(parseNginxAccess('1.2.3.4 - - [13/Nov/2026:23:17:00 +0530] "GET / HTTP/2.0" 502 1 "-" "dusk-loadtest/1 (qa)"')).toBeNull();
    expect(parseNginxAccess('1.2.3.4 - - [13/Nov/2026:23:17:00 +0530] "GET / HTTP/2.0" 200 1 "-" "x"')).toBeNull();
    // the box's access log is shared with other sites: their answers are not dusk's
    expect(parseNginxAccess('1.2.3.4 - - [10/Dec/2026:00:21:53 +0530] "GET /api/generations/showcase-collection?tag=a HTTP/2.0" 500 21 "-" "node"')).toBeNull();
    expect(parseNginxAccess('1.2.3.4 - - [11/Dec/2026:04:13:45 +0530] "POST /api/telemetry HTTP/2.0" 500 21 "https://make.design/signup" "Mozilla"')).toBeNull();
    expect(parseNginxAccess('1.2.3.4 - - [11/Dec/2026:04:13:45 +0530] "GET /api/cloud/desktop/session HTTP/2.0" 502 21 "https://dusk.bot/app" "Mozilla"')).toMatchObject({ text: "http 502 GET /api/cloud/desktop/session" });
    expect(parseJournal(JSON.stringify({ MESSAGE: "docker gate: refused", _SYSTEMD_UNIT: "omb-docker-gate.service", __REALTIME_TIMESTAMP: "1763000000000000" })))
      .toEqual({ at: 1763000000000, text: "docker gate: refused", unit: "omb-docker-gate" });
  });

  it("the trail: failed answers, slow requests and drops, never a long poll or a stream that ran long", () => {
    expect(trailLine({ ev: "link.req", method: "POST", path: "/api/bots/3955ec9c-0473-4f66-a089-6af114313c80/computer/control", status: 200, ms: 14125, via: "relay" }).text)
      .toBe("trail link.req: slow POST /api/bots/:id/computer/control (over 3 s, via relay)");
    expect(trailLine({ ev: "api.call", method: "POST", path: "/api/x", status: 409, ms: 10 }).text).toBe("trail api.call: POST /api/x answered 409");
    expect(trailLine({ ev: "link.req", method: "GET", path: "/api/events", status: 200, ms: 14000, kind: "chat-stream" })).toBeNull();
    expect(trailLine({ ev: "desktop.stream.end", ms: 16910 })).toBeNull();
    expect(trailLine({ ev: "link.relay.retry", msg: "the relay closed the stream" }).text).toBe("trail link.relay.retry: the relay closed the stream");
    expect(trailLine({ ev: "ui.click", control: "x" })).toBeNull();
  });

  it("a failed turn carries why it stopped, so each cause is its own signature", () => {
    const end = { ev: "bot.turn.end", bot: "b", thread: "t", turn: "u", ok: false, ms: 120 };
    expect(trailLine({ ...end, stop: "api_error" }).text).toBe("trail bot.turn.end: api_error");
    expect(trailLine({ ...end, stop: "quota" }).text).toBe("trail bot.turn.end: quota");
    expect(signature(trailLine({ ...end, stop: "auth_required" }).text)).not.toBe(signature(trailLine({ ...end, stop: "quota" }).text));
  });

  it("names the cause of the account service's dropped answers and leaves its other persistence lines unexplained", () => {
    const known = (text) => rank(group([{ at: 1, source: "contabo:dusk-account-prod", text }], { samples: 1 }))[0].known;
    expect(known("persistence: a response was dropped because its changes were not written (a write has run 10838 ms; waiting on state, clouds, auth)")).toMatch(/cacheSizeGB/);
    expect(known("persistence: 32 more responses were dropped in the 30 s after (a write has run 9427 ms; waiting on state, clouds, auth, slack-edge)")).toMatch(/cacheSizeGB/);
    expect(known("persistence: a response was dropped because its changes were not written (cannot write auth: MongoServerError code 11000; waiting on auth)")).toBeNull();
  });

  it("groups by source and signature, ranks errors and counts first, says what is known, and marks what is new", () => {
    const at = (minute) => Date.parse("2026-11-13T00:00:00Z") + minute * 60_000;
    const lines = [
      ...Array.from({ length: 5 }, (_, i) => ({ at: at(i), source: "mac:server.log", text: `egress: the home's public address is unknown (timeout); asking again in ${30 + i} s` })),
      { at: at(9), source: "mac:server.log", text: "two places: this computer was not told where the other bots live (fetch failed)" },
      { at: at(3), source: "mac:server.log", text: "startup: ready 200ms" },
      { at: at(4), source: "contabo:x", text: "    at foo (file.ts:1:2)" },
    ];
    const groups = group(lines);
    expect(groups.map((entry) => entry.count)).toEqual([5, 1, 1]);
    const egress = groups.find((entry) => entry.signature.startsWith("egress"));
    expect([egress.first, egress.last]).toEqual([at(0), at(4)]);
    const seen = new Map([[egress.key, 1]]);
    const ranked = rank(groups, seen);
    expect(ranked.map((entry) => entry.signature.slice(0, 10))).toEqual(["egress: th", "two places", "startup: r"]);
    expect(ranked[0].known).toMatch(/fixed/);
    expect(ranked.map((entry) => entry.new)).toEqual([false, true, true]);
    expect(rank(group(lines), null).every((entry) => !entry.new)).toBe(true);
  });

  it("keeps the signatures it saw between runs", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "log-doctor-"));
    const file = path.join(dir, "seen.json");
    expect(readSeen(file)).toBeNull();
    writeSeen(file, [{ key: "a" }, { key: "b" }], null, 1000);
    const back = readSeen(file);
    expect([back.lastRun, [...back.seen.keys()]]).toEqual([1000, ["a", "b"]]);
    fs.rmSync(dir, { recursive: true });
  });

  it("this computer's folder, Oracle's journal and Contabo's logs, each read by its own parser", async () => {
    const since = Date.parse("2026-11-12T00:00:00Z");
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "log-doctor-"));
    fs.writeFileSync(path.join(dir, "server.log"), "[2026-11-11T00:00:00.000Z] too old\n[2026-11-13T00:00:00.000Z] one home: the top-up waits (fetch failed)\n");
    fs.writeFileSync(path.join(dir, "trail.jsonl"), `${JSON.stringify({ ts: "2026-11-13T00:00:01.000Z", ev: "api.call", src: "renderer", method: "GET", path: "/api/x", status: 500, ms: 3 })}\n`);
    const local = await readLocal([dir], since);
    expect(local.map((line) => [line.source, line.text])).toEqual([["mac:server.log", "one home: the top-up waits (fetch failed)"], ["mac:trail-renderer", "trail api.call: GET /api/x answered 500"]]);
    fs.rmSync(dir, { recursive: true });

    const asked = [];
    const oracle = await readOracle(since, async (host, command) => {
      asked.push([host, command]);
      return `${JSON.stringify({ MESSAGE: "link: tunnel retrying (x)", _SYSTEMD_UNIT: "duskbot-link.service", __REALTIME_TIMESTAMP: String(Date.parse("2026-11-13T00:00:00Z") * 1000) })}\n`;
    });
    expect(oracle).toMatchObject([{ source: "oracle:duskbot-link", text: "link: tunnel retrying (x)" }]);
    expect(asked[0][1]).toMatch(/^journalctl -u duskbot -u duskbot-link -u omb-docker-gate -u dusk-link-node --since @\d+ /);

    const contabo = await readContabo(since, async () => [
      "@@ dusk-account", "2026-11-13T00:00:00.000Z ERR persistence: another account service holds the writer lease; waiting", "2026-11-13T00:00:00.000Z ERR     at x (y:1:2)",
      "@@ nginx-error", "2026/11/13 00:00:00 [error] 1#1: *2 upstream timed out, client: 1.2.3.4, server: dusk.bot",
      "@@ nginx-access", '1.2.3.4 - - [13/Nov/2026:05:30:00 +0530] "GET /v1/me HTTP/2.0" 502 1 "-" "Mozilla"', "",
    ].join("\n"));
    expect(contabo.map((line) => line.source)).toEqual(["contabo:dusk-account", "contabo:dusk-account", "contabo:nginx-error", "contabo:nginx-access"]);
    expect(group(contabo)).toHaveLength(3);
  });

  it("reads every nginx rotation that reaches into the window, not only the last two files", async () => {
    const since = Date.parse("2026-12-04T00:00:00Z");
    let command = "";
    await readContabo(since, async (_host, asked) => { command = asked; return ""; });
    expect(command).toContain(`find /var/log/nginx -maxdepth 1 -name 'access.log*' -newermt @${since / 1000}`);
    expect(command).toContain(`find /var/log/nginx -maxdepth 1 -name 'error.log*' -newermt @${since / 1000}`);
    expect(command).toMatch(/nice -n 19 zcat -f/);
  });

  it("reads a log too long to spread into one push (two weeks of a busy service)", async () => {
    const since = Date.parse("2026-11-12T00:00:00Z");
    const many = Array.from({ length: 200_000 }, (_, n) => `2026-11-13T00:00:00.000Z OUT line ${n}`);
    const contabo = await readContabo(since, async () => ["@@ dusk-account-prod", ...many, ""].join("\n"));
    expect(contabo).toHaveLength(200_000);
  });
});
