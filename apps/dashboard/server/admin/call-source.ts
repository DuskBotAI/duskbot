import { AsyncLocalStorage } from "node:async_hooks";

type Detail = Record<string, string | number | boolean | null>;
const calls = new AsyncLocalStorage<string>();

/** runs a request that came with an admin grant, so whatever it writes to the audit log says so, and which grant it was */
export const asTool = <T>(grant: string, work: () => T): T => calls.run(grant, work);
export const withSource = (detail: Detail): Detail => { const grant = calls.getStore(); return grant ? { ...detail, source: "mcp", grant } : detail; };
