/** A part of `GET /api/boot` its own route refused: that route's status and error. */
export interface BootRefusal {
  refused: number;
  error?: string;
}

/** The routes `GET /api/boot` reads, by part: `chat` is `GET /api/bots` (with its `messages` and `selected`, and its
 * `cursor` for the live stream), `routines` is `GET /api/routines` (with its `since`), and the rest are their plain
 * `GET /api/<name>`. */
export interface BootParts {
  chat: unknown;
  instances: unknown;
  config: unknown;
  routines: unknown;
  notifications: unknown;
  webhooks: unknown;
}

/** `GET /api/boot?messages=&selected=&since=`: the app's start-up reads in one reply. Each part is exactly what its own
 * route answers this caller, or that route's refusal; one refused part never fails the others. A server without this
 * route answers 404, and the client makes the separate reads. */
export type BootReply<Parts extends BootParts = BootParts> = { [K in keyof BootParts]: Parts[K] | BootRefusal };
