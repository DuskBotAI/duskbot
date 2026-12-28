import { AsyncLocalStorage } from "node:async_hooks";

type Detail = Record<string, string | number | boolean | null>;
const calls = new AsyncLocalStorage<"mcp">();

/** runs a request that came with an admin grant, so whatever it writes to the audit log says so */
export const asTool = <T>(work: () => T): T => calls.run("mcp", work);
export const withSource = (detail: Detail): Detail => { const source = calls.getStore(); return source ? { ...detail, source } : detail; };
