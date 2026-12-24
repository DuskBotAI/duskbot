export declare const COMPANION_PORT_TAKEN_EXIT: 75;
export declare function companionExit(options: { code: number | null | undefined; expected?: boolean; started: boolean; port?: number; problem?: string | null }): { crash: string | null; error: string | null };
