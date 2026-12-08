import { readSessionState, type SessionState } from "./session";

type OwnerBridge = { ownerResync?: () => Promise<boolean | null> } | undefined;

const RETRY_DELAYS_MS = [0, 600, 1500, 3000];
const STARTING_POLL_MS = 1_000;
const STARTING_LIMIT_MS = 90_000;

/** The desktop window's own server refused it: hand the server the desktop key again and read the session until it
 * lets the window in, waiting while main says the server is still starting (a first launch, a restart). `pair` when
 * this page is not the desktop app's own server, so pairing is the right answer. */
export async function recoverDesktopOwner(
  bridge: OwnerBridge,
  read: () => Promise<SessionState> = () => readSessionState(),
  wait: (ms: number) => Promise<void> = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
): Promise<SessionState | "pair" | "refused"> {
  if (!bridge?.ownerResync) return "pair";
  let tries = 0;
  let starting = 0;
  while (tries < RETRY_DELAYS_MS.length) {
    await wait(RETRY_DELAYS_MS[tries]!);
    // a main that can't answer (an older app, a window without the channel) is not one whose server is starting
    const sent = await bridge.ownerResync().catch(() => null);
    if (sent === null) return "pair";
    if (sent === false && starting < STARTING_LIMIT_MS) {
      starting += STARTING_POLL_MS;
      await wait(STARTING_POLL_MS);
      continue;
    }
    tries++;
    const session = await read();
    if (session.kind !== "unauthenticated") return session;
  }
  return "refused";
}
