import { createContext, useContext } from "react";

import type { MeResponse } from "./contract";

export type Session = { state: "loading" } | { state: "failed" } | ({ state: "ready" } & MeResponse);

export const SessionContext = createContext<Session>({ state: "loading" });

export function useSession(): Session {
  return useContext(SessionContext);
}
