// omb-screen's free_display: a screen stopped a moment ago (another bot's turn on the slot, a cloud's resume) may still
// hold its ports for a second or two; the next screen waits for them instead of failing the bot's computer at once
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it as vitestIt } from "vitest";

// omb-screen runs inside the linux bot computer; its display and socket calls are not windows ones
const it = process.platform === "win32" ? vitestIt.skip : vitestIt;

const source = readFileSync(join(import.meta.dirname, "..", "deploy/bot-desktop/rootfs/usr/local/bin/omb-screen"), "utf8");
// the script's definitions, without its signal handler and main()
const definitions = source.slice(0, source.indexOf("signal.signal(signal.SIGTERM, cancel)"));

// a port that answers like a live server: it takes every connection until it is closed
const SERVE = `
import socket, threading
def serve(port):
    held = socket.socket(); held.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1); held.bind(("127.0.0.1", port)); held.listen(16)
    def loop():
        while True:
            try: held.accept()[0].close()
            except OSError: return
    threading.Thread(target=loop, daemon=True).start()
    return held
`;

function run(body: string): string {
  const script = `${definitions}\n${SERVE}\n${body}`;
  // on stdin: windows refuses a command line as long as the script
  return execFileSync("python3", ["-I", "-"], { input: script, encoding: "utf8", timeout: 30_000 }).trim();
}

it("waits for a port that closes within its wait, then frees the display", () => {
  const out = run(`
import socket, threading, time
display = 21
held = serve(9222 + display)
threading.Timer(1.0, held.close).start()
started = time.monotonic()
free_display(display, wait=5)
print(f"freed {time.monotonic() - started:.1f}")
`);
  const seconds = Number(/^freed ([\d.]+)$/.exec(out)?.[1]);
  expect(seconds).toBeGreaterThanOrEqual(0.9);
  expect(seconds).toBeLessThan(3);
});

it("still refuses a port that stays in use past its wait", () => {
  const out = run(`
import socket
display = 20
held = serve(5900 + display)
try:
    free_display(display, wait=0.5)
    print("freed")
except RuntimeError as error:
    print(f"refused: {error}")
`);
  expect(out).toBe("refused: An independent screen port is already in use");
});
