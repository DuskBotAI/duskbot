// how the CLI calls $BROWSER on Windows: a batch file that notes its raw arguments, link values masked
import { spawn } from "node:child_process"; import { mkdtempSync, writeFileSync, readFileSync, readdirSync } from "node:fs"; import { tmpdir } from "node:os"; import { join } from "node:path";
const mask = s => s.replace(/((?:code_challenge|state|client_id|login_hint|orgUUID)(?:=|%3D))[^&"\s]+/g, "$1...");
const [cli, ...args] = process.argv.slice(2);
for (const kind of ["cmd", "exe", "none"]) {
  const dir = mkdtempSync(join(tmpdir(), "probe-")), env = { ...process.env, NO_COLOR: "1" };
  if (kind === "cmd") { writeFileSync(join(dir, "open.cmd"), '@echo off\r\n>>"%~dp0seen" echo RAW %*\r\n>>"%~dp0seen" echo LINE %cmdcmdline%\r\n'); env.BROWSER = join(dir, "open.cmd"); }
  if (kind === "exe") { env.BROWSER = process.env.RECORD_EXE; env.RECORD_TO = join(dir, "seen"); }
  if (kind === "none") delete env.BROWSER;
  const at = Date.now(), child = spawn(cli, args, { env, stdio: ["pipe", "pipe", "pipe"], shell: /\.cmd$/i.test(cli) }); let out = "", linkAt = null, seenAt = null;
  const on = d => { out += d; if (!linkAt && /https:/.test(out)) linkAt = Date.now() - at; }; child.stdout.on("data", on); child.stderr.on("data", on); child.on("error", e => { out += "ERR " + e.message; });
  while (Date.now() - at < 14000) { await new Promise(r => setTimeout(r, 100)); if (!seenAt && readdirSync(dir).includes("seen")) seenAt = Date.now() - at; if (seenAt && Date.now() - at > seenAt + 1500) break; }
  console.log(`\n== ${args.join(" ")} with BROWSER=${kind}: link printed after ${linkAt} ms, ${kind} called after ${seenAt ?? "NEVER"} ms, exit ${child.exitCode}`);
  try { console.log("   called with:", mask(readFileSync(join(dir, "seen"), "utf8")).slice(0, 900)); } catch {} console.log("   printed:", mask(out).replace(/\s+/g, " ").slice(0, 500));
  spawn("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" }); await new Promise(r => setTimeout(r, 1500));
} process.exit(0);
