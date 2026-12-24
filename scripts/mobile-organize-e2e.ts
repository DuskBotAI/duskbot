// Organizing bots from the phone, against the desktop renderer, each in its own headless Chrome on an isolated fixture:
// a bot moved to another folder from the phone's hold menu, and folders dragged into a new order on the phone, show on
// the desktop without a reload; a folder moved on the desktop and a bot moved there show on the phone the same way.
//
//   node --experimental-strip-types scripts/mobile-organize-e2e.ts [--shots <dir>] [--before]
//
// --before stops after the first phone screenshots (for a tree without the change). It never touches a running app.
import { spawn, type ChildProcess } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { WELCOME_VERSION } from "../electron/onboarding-record.mjs";
import { openHeadlessChrome, type HeadlessPage } from "./testing/headless-chrome.ts";

const args = process.argv.slice(2);
const shotsDir = args.includes("--shots") ? args[args.indexOf("--shots") + 1]! : null;
const beforeOnly = args.includes("--before");
const dark = args.includes("--dark");

const results: Array<{ step: string; ok: boolean }> = [];
function check(step: string, ok: boolean, detail = "") {
  results.push({ step, ok });
  console.log(`${ok ? "ok  " : "FAIL"} ${step}${detail ? `: ${detail}` : ""}`);
}
const children: ChildProcess[] = [];
const cleanups: Array<() => unknown> = [];

const freePort = () => new Promise<number>((resolve, reject) => {
  const probe = createServer();
  probe.once("error", reject);
  probe.listen(0, "127.0.0.1", () => { const { port } = probe.address() as { port: number }; probe.close(() => resolve(port)); });
});

function start(argv: string[], env: Record<string, string> = {}): ChildProcess {
  const child = spawn(process.execPath, argv, { stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, ...env } });
  children.push(child);
  return child;
}

function printed(child: ChildProcess, pattern: RegExp, what: string, ms = 120_000): Promise<RegExpExecArray> {
  return new Promise((resolve, reject) => {
    let text = "";
    const timer = setTimeout(() => reject(new Error(`${what} did not start within ${ms / 1000} s: ${text.slice(-300)}`)), ms);
    const read = (chunk: Buffer) => {
      text += chunk.toString();
      const match = pattern.exec(text);
      if (match) { clearTimeout(timer); resolve(match); }
    };
    child.stdout!.on("data", read);
    child.stderr!.on("data", read);
    child.once("exit", (code) => { clearTimeout(timer); reject(new Error(`${what} exited ${code}: ${text.slice(-300)}`)); });
  });
}

async function waitFor(what: () => Promise<boolean>, ms: number): Promise<boolean> {
  const until = Date.now() + ms;
  for (;;) {
    if (await what().catch(() => false)) return true;
    if (Date.now() > until) return false;
    await delay(200);
  }
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const phoneFolders = (page: HeadlessPage) => page.evaluate(`[...document.querySelectorAll("[data-home-folder]")].map((el) => el.dataset.homeFolder)`) as Promise<string[]>;
const phoneFolderOf = (page: HeadlessPage, name: string) => page.evaluate(`(() => {
  const row = [...document.querySelectorAll("[data-flip-key]")].find((el) => el.innerText.split("\\n")[0].trim() === ${JSON.stringify(name)});
  return row?.closest("[data-home-folder]")?.dataset.homeFolder ?? (row ? "" : null);
})()`) as Promise<string | null>;
const desktopFolders = (page: HeadlessPage, among: string[]) => page.evaluate(`[...new Set([...document.querySelectorAll("[data-section]")].map((el) => el.dataset.section))].filter((name) => ${JSON.stringify(among)}.includes(name))`) as Promise<string[]>;

async function shot(page: HeadlessPage, name: string) {
  if (!shotsDir) return;
  await delay(450);
  writeFileSync(join(shotsDir, `${name}.png`), await page.capture());
  console.log(`shot ${join(shotsDir, `${name}.png`)}`);
}

async function rectOf(page: HeadlessPage, selector: string): Promise<{ x: number; y: number; top: number; bottom: number } | null> {
  return page.evaluate(`(() => {
    const el = ${selector};
    if (!el) return null;
    el.scrollIntoView({ block: "center" });
    const box = el.getBoundingClientRect();
    return { x: box.left + box.width / 2, y: box.top + box.height / 2, top: box.top, bottom: box.bottom };
  })()`);
}
const rowSelector = (name: string) => `[...document.querySelectorAll("[data-flip-key] button, [data-flip-key] [data-home-reorder-row]")].find((el) => el.innerText.split("\\n")[0].trim() === ${JSON.stringify(name)})`;

/** The right click the web build answers with the page's own hold menu, as a held finger opens it on a phone. */
async function holdMenu(page: HeadlessPage, name: string): Promise<boolean> {
  const at = await rectOf(page, rowSelector(name));
  if (!at) return false;
  await page.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: at.x, y: at.y });
  await page.send("Input.dispatchMouseEvent", { type: "mousePressed", x: at.x, y: at.y, button: "right", clickCount: 1 });
  await page.send("Input.dispatchMouseEvent", { type: "mouseReleased", x: at.x, y: at.y, button: "right", clickCount: 1 });
  return waitFor(() => page.evaluate(`Boolean(document.querySelector("[role=menu]"))`), 5000);
}
const menuItem = (page: HeadlessPage, label: string) => page.evaluate(`(() => {
  const item = [...document.querySelectorAll("[role=menu] [role=menuitem], [role=menu] button")].find((el) => el.innerText.trim() === ${JSON.stringify(label)});
  item?.click();
  return Boolean(item);
})()`);

/** A finger holds a folder's heading still, then drags it to `toY` in small steps and lets go. */
async function dragFolder(page: HeadlessPage, name: string, toY: (from: number) => Promise<number>, midShot?: string) {
  const at = await rectOf(page, `document.querySelector('[data-home-folder-handle=${JSON.stringify(name)}]')`);
  if (!at) return false;
  const touch = (type: string, y: number) => page.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x: at.x, y, id: 1 }] });
  await touch("touchStart", at.y);
  await delay(450);
  const target = await toY(at.y);
  const steps = 18;
  for (let i = 1; i <= steps; i++) { await touch("touchMove", at.y + ((target - at.y) * i) / steps); await delay(24); }
  await delay(250);
  if (midShot) await shot(page, midShot);
  await touch("touchEnd", target);
  await delay(600);
  return true;
}

async function main() {
  if (shotsDir) mkdirSync(shotsDir, { recursive: true });
  const fixture = start(["--experimental-strip-types", "scripts/control-dusk.ts", "launch"]);
  const harness = (await printed(fixture, /"url":\s*"(http:\/\/127\.0\.0\.1:(\d+))"/, "the fixture"))[1]!;
  const harnessPort = new URL(harness).port;
  console.log(`fixture ${harness}`);
  const api = async (method: string, path: string, body?: unknown) => {
    const response = await fetch(`${harness}${path}`, { method, headers: body === undefined ? {} : { "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
    return { status: response.status, body: await response.json().catch(() => null) as any };
  };
  const sectionOf = async (botId: string) => ((await api("GET", "/api/bots")).body.bots.find((bot: { id: string }) => bot.id === botId)?.section ?? "") as string;
  const uiPref = async (name: string) => (await api("GET", "/api/settings-sync/ui")).body?.prefs?.[name]?.value as string | null;

  await api("PATCH", "/api/config", { onboarding: { completedAt: new Date().toISOString(), version: WELCOME_VERSION, hintsSeen: [] }, language: "en" });
  const ids: Record<string, string> = {};
  for (const [name, color, section] of [["Nova", "teal", "Research"], ["Quill", "pink", "Research"], ["Rivet", "orange", "Ops"], ["Tally", "blue", "Ops"], ["Juno", "purple", "Writing"], ["Echo", "green", ""], ["Basil", "yellow", ""]] as const) {
    const created = await api("POST", "/api/bots", { name, color });
    ids[name] = created.body.bot.id;
    if (section) await api("PATCH", `/api/bots/${ids[name]}`, { section });
  }
  check("fixture bots in three folders", await sectionOf(ids.Rivet!) === "Ops");

  const desktopPort = await freePort(), phonePort = await freePort();
  const desktopServer = start(["node_modules/vite/bin/vite.js"], { DUSK_PORT: harnessPort, DUSK_UI_PORT: String(desktopPort) });
  const phoneServer = start(["node_modules/vite/bin/vite.js", "--config", "apps/mobile/vite.config.ts"], { DUSK_PORT: harnessPort, DUSK_MOBILE_PORT: String(phonePort) });
  await Promise.all([printed(desktopServer, /ready in/, "the desktop page server"), printed(phoneServer, /ready in/, "the phone page server")]);

  const profiles = [mkdtempSync(join(tmpdir(), "dusk-organize-desktop-")), mkdtempSync(join(tmpdir(), "dusk-organize-phone-"))];
  cleanups.push(() => { for (const dir of profiles) rmSync(dir, { recursive: true, force: true }); });
  const desktop = await openHeadlessChrome(profiles[0]!);
  const phone = await openHeadlessChrome(profiles[1]!);
  cleanups.push(() => desktop.close(), () => phone.close());
  await desktop.send("Emulation.setDeviceMetricsOverride", { width: 1360, height: 860, deviceScaleFactor: 1, mobile: false });
  await phone.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await phone.send("Emulation.setTouchEmulationEnabled", { enabled: true });
  if (dark) await phone.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: "dark" }] });
  const errors: string[] = [];
  await phone.send("Runtime.enable");
  phone.on("Runtime.exceptionThrown", (event) => errors.push(String(event.exceptionDetails?.exception?.description ?? event.exceptionDetails?.text)));
  phone.on("Runtime.consoleAPICalled", (event) => { if (event.type === "error") errors.push(event.args.map((arg: { value?: unknown; description?: string }) => arg.value ?? arg.description).join(" ")); });
  for (const page of [desktop, phone]) await page.send("Emulation.setFocusEmulationEnabled", { enabled: true });
  await desktop.send("Page.navigate", { url: `http://127.0.0.1:${desktopPort}/` });
  await phone.send("Page.navigate", { url: `http://127.0.0.1:${phonePort}/` });

  check("phone lists the bots", await waitFor(() => phone.evaluate(`document.body.innerText.includes("Juno")`), 90_000));
  check("desktop lists the folders", await waitFor(async () => (await desktopFolders(desktop, ["Research", "Ops", "Writing"])).length === 3, 90_000));
  await delay(1500);
  // the fixture's first-run consent sheet sits over the list
  await phone.evaluate(`[...document.querySelectorAll("button")].find((el) => el.innerText.trim() === "Not now")?.click()`);
  await delay(1200);
  await shot(phone, "phone-home");
  check("phone holds Echo's menu", await holdMenu(phone, "Echo"));
  await shot(phone, "phone-hold-menu");
  if (beforeOnly) return;

  // a bot moved to another folder from the phone
  check("the hold menu offers Move to", await menuItem(phone, "Move to"));
  check("a sheet lists the folders", await waitFor(() => phone.evaluate(`Boolean(document.querySelector("[data-move-to='Writing']"))`), 5000));
  await shot(phone, "phone-move-sheet");
  await phone.evaluate(`document.querySelector("[data-move-to='Writing']").click()`);
  check("the server keeps Echo in Writing", await waitFor(async () => await sectionOf(ids.Echo!) === "Writing", 10_000));
  check("the phone shows Echo in Writing", await waitFor(async () => await phoneFolderOf(phone, "Echo") === "Writing", 10_000));
  check("the desktop shows Echo in Writing without a reload", await waitFor(() => desktop.evaluate(`(() => {
    const head = [...document.querySelectorAll("[data-section='Writing']")][0];
    const section = head?.closest("[data-sidebar-section-id]");
    return Boolean(section && section.innerText.includes("Echo"));
  })()`), 15_000));
  await shot(phone, "phone-moved");

  // a bot moved on the desktop shows on the phone
  await api("PATCH", `/api/bots/${ids.Basil!}`, { section: "Ops" });
  check("a bot the desktop moves shows in its folder on the phone", await waitFor(async () => await phoneFolderOf(phone, "Basil") === "Ops", 15_000));

  // folders dragged into a new order on the phone
  const start0 = await phoneFolders(phone);
  check("phone folders start in the workspace's order", start0.length === 3, start0.join(", "));
  check("the hold menu enters reorder", await holdMenu(phone, "Nova") && await menuItem(phone, "Reorder chats"));
  check("folder headings show a handle", await waitFor(() => phone.evaluate(`document.querySelectorAll("[data-home-folder-handle]").length === 3`), 5000));
  // the hold menu's scrim is still leaving
  await delay(800);
  await shot(phone, "phone-reorder-mode");
  const last = start0.at(-1)!;
  await dragFolder(phone, last, async () => (await rectOf(phone, `document.querySelector('[data-home-folder=${JSON.stringify(start0[0])}]')`))!.top + 8, "phone-folder-lifted");
  const expected = [last, ...start0.slice(0, -1)];
  check("the phone shows the new folder order", await waitFor(async () => same(await phoneFolders(phone), expected), 5000), (await phoneFolders(phone)).join(", "));
  check("the order reaches the server", await waitFor(async () => JSON.parse(await uiPref("duskbot.sidebarSectionOrder.simple.v1") ?? "[]").filter((id: string) => id.startsWith("section:")).map((id: string) => id.slice("section:".length)).join() === expected.join(), 10_000));
  check("the desktop shows it without a reload", await waitFor(async () => same(await desktopFolders(desktop, expected), expected), 15_000), (await desktopFolders(desktop, expected)).join(", "));
  await phone.evaluate(`[...document.querySelectorAll("[data-home-reorder] button")].find((el) => el.innerText.trim() === "Done")?.click()`);
  await shot(phone, "phone-reordered");

  // a folder moved on the desktop shows on the phone
  const opened = await desktop.evaluate(`(() => { try {
    const head = [...document.querySelectorAll(${JSON.stringify(`[data-section="${expected[0]}"]`)})].find((el) => el.offsetParent !== null);
    if (!head) return "no heading";
    const box = head.getBoundingClientRect();
    head.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2, clientX: box.left + 20, clientY: box.top + 10 }));
    return "ok";
  } catch (error) { return String(error); } })()`);
  check("the desktop opens the folder's menu", opened === "ok", opened);
  const moved = await waitFor(() => menuItem(desktop, "Move down"), 5000);
  check("the desktop's folder menu moves it down", moved, moved ? "" : String(await desktop.evaluate(`[...document.querySelectorAll("[role=menu]")].map((el) => el.innerText).join(" / ") || "no menu"`)));
  const fromDesktop = [expected[1]!, expected[0]!, expected[2]!];
  check("the desktop shows its own move", await waitFor(async () => same(await desktopFolders(desktop, fromDesktop), fromDesktop), 5000), (await desktopFolders(desktop, fromDesktop)).join(", "));
  check("the phone shows the desktop's folder order without a reload", await waitFor(async () => same(await phoneFolders(phone), fromDesktop), 15_000), (await phoneFolders(phone)).join(", "));
  await shot(phone, "phone-after-desktop-move");

  check("no page errors on the phone", errors.length === 0, errors.slice(0, 3).join(" | "));
}

try {
  await main();
} catch (error) {
  check("the run finished", false, error instanceof Error ? error.message : String(error));
} finally {
  for (const cleanup of cleanups.reverse()) { try { cleanup(); } catch {} }
  for (const child of children.reverse()) child.kill("SIGINT");
}
const failed = results.filter((one) => !one.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
