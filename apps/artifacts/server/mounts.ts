import type { IncomingMessage, ServerResponse } from "node:http";

/** What `server/usercontent.ts` exports for local runs, where one port answers both hosts: `createUsercontentHandler`. */
export type CreateUsercontentHandler = (options: { env: NodeJS.ProcessEnv; origin: string; mode: "site" | "opaque" }) => (req: IncomingMessage, res: ServerResponse) => void;
