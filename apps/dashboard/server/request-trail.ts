import type { IncomingMessage, ServerResponse } from "node:http";

import { TRAIL_HEADER, trail, validTrailId } from "../../../electron/trail.mjs";

const ok = (status: number) => status >= 200 && status < 400;
const offeredOrNot = (status: number) => ok(status) || status === 404 || status === 402;
const takenOrNot = (status: number) => ok(status) || status === 404;

/** the apps' timed asks and the answers each gets as a matter of course: a line for each would leave the service log,
 *  rotated at 2 MB, holding only hours. Any other answer, a 5xx or a slow one is still a line. */
const ROUTINE = new Map<string, (status: number) => boolean>([
  ["/api/cloud/desktop/session", ok],
  ["/api/cloud/desktop/services/artifacts", offeredOrNot],
  ["/api/cloud/desktop/services/pages", offeredOrNot],
  ["/api/cloud/desktop/services/x-index", offeredOrNot],
  ["/api/cloud/desktop/services/x", offeredOrNot],
  ["/api/cloud/desktop/move-status", takenOrNot],
  ["/api/cloud/desktop/moved", takenOrNot],
  ["/api/cloud/desktop/kept", takenOrNot],
  ["/api/cloud/desktop/moved-to", takenOrNot],
  ["/api/public/config", ok],
]);
export const SLOW_MS = 2_000;

/** answers a route itself calls routine, whatever their status (a device sign-in still waiting: 400 authorization_pending) */
const routineAnswers = new WeakSet<object>();
export function markRoutine(res: object): void {
  routineAnswers.add(res);
}

export function traceWorthy(path: string | undefined, status: number, ms: number, res?: object): boolean {
  if (ms >= SLOW_MS || status >= 500) return true;
  if (res && routineAnswers.has(res)) return false;
  return !ROUTINE.get((path ?? "").split("?")[0]!)?.(status);
}

export function traced<T>(handle: (req: IncomingMessage, res: ServerResponse) => T, line: (fields: Record<string, unknown>) => void = fields => trail("cloud.req", fields)) {
  return (req: IncomingMessage, res: ServerResponse): T => {
    const cid = req.headers[TRAIL_HEADER];
    if (validTrailId(cid)) {
      const startedAt = Date.now();
      res.once("close", () => {
        const ms = Date.now() - startedAt;
        if (traceWorthy(req.url, res.statusCode, ms, res)) line({ cid, method: req.method, path: req.url, status: res.statusCode, ms });
      });
    }
    return handle(req, res);
  };
}
