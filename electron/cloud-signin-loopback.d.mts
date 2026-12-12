export declare const DESKTOP_HOP_PATH: "/dusk-signin";
export interface SignInLoopback { port: number; close(): void }
export interface SignInLoopbackOptions {
  path: string;
  accept(asked: { code: string; grant: string }): Promise<string | null> | string | null;
  ttlMs: number;
  warn?: (message: string) => void;
  create?: typeof import("node:http").createServer;
}
export declare function openSignInLoopback(options: SignInLoopbackOptions): Promise<SignInLoopback>;
export declare function listenForHop(open: ((options: SignInLoopbackOptions) => Promise<SignInLoopback>) | null, options: SignInLoopbackOptions): Promise<SignInLoopback | null>;
