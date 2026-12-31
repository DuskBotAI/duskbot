import type { IncomingMessage, ServerResponse } from "node:http";
import type { EmailSignIn, SignInAllowList } from "./account-signin.ts";
import { allowedScopes } from "./account-signin.ts";
import { normalizeAccountEmail } from "../electron/control-plane-client.mjs";
import { CLOUD_PERSONAL_REFUSAL } from "./cloud-owner.ts";
import { json, readBody } from "./harness/http.ts";
import { cookieMaxAgeSeconds, type SessionRegistry } from "./sessions.ts";
import { labelFromUserAgent, requestOrigin, requestSource, serializeSessionCookie } from "./request-auth.ts";
import type { PasswordStore } from "./passwords.ts";
import type { EnvironmentDescriptor } from "./environment.ts";

export function createAccountSignInRoutes(deps: {
  cloud: boolean; desktop: boolean; emailSignIn: EmailSignIn; passwords: PasswordStore; sessions: SessionRegistry;
  allow: () => SignInAllowList; environment: () => EnvironmentDescriptor; cookieName: string;
}) {
  const { emailSignIn, passwords, sessions } = deps;
  let hashing = 0;
  return async (req: IncomingMessage, res: ServerResponse, path: string, method: string): Promise<boolean> => {
    if (method !== "POST" || !["/api/auth/email/start", "/api/auth/email/verify", "/api/auth/password"].includes(path)) return false;
    if (deps.cloud) { json(res, 403, { error: CLOUD_PERSONAL_REFUSAL, code: "cloud_personal" }); return true; }
    if (!/^application\/json\b/i.test(String(req.headers["content-type"] ?? ""))) {
      json(res, 415, { error: "send the sign-in request as JSON (content-type: application/json)" }); return true;
    }
    const password = path === "/api/auth/password";
    if (password ? deps.desktop || !passwords.enabled() : !emailSignIn.enabled()) {
      json(res, 404, { error: "this sign-in method is not set up on this server; use a pairing code" }); return true;
    }
    const source = requestSource(req);
    const allowed = sessions.attemptAllowed(source);
    if (!allowed.ok) { json(res, 429, { error: `too many failed sign-in attempts from your address; try again in ${Math.ceil(allowed.retryAfterMs / 1000)}s` }); return true; }
    if (password && hashing >= 4) { json(res, 429, { error: "sign-in is busy; try again in a moment" }); return true; }
    const body = await readBody(req);
    const email = typeof body?.email === "string" ? body.email : "";
    if (path === "/api/auth/email/start") {
      const started = await emailSignIn.start(email);
      if (!started.ok) {
        if (started.status === 403) sessions.noteFailure(source);
        json(res, started.status, { error: started.error });
      } else json(res, 200, { ok: true });
      return true;
    }
    const verified = await (async () => {
      if (!password) return emailSignIn.verify(email, typeof body?.code === "string" ? body.code : "");
      if (hashing >= 4) return { ok: false as const, status: 429, error: "sign-in is busy; try again in a moment" };
      hashing += 1;
      try {
        const address = normalizeAccountEmail(email);
        const version = await passwords.verify(address, typeof body?.password === "string" ? body.password : "");
        const scopes = allowedScopes(address, deps.allow());
        if (!version || !scopes || passwords.version(address) !== version) return { ok: false as const, status: 401, error: "email or password is incorrect" };
        return { ok: true as const, email: address, scopes, userId: undefined, passwordVersion: version };
      } finally { hashing -= 1; }
    })();
    if (!verified.ok) {
      if (verified.status === 401 || verified.status === 403) sessions.noteFailure(source);
      json(res, verified.status, { error: verified.error }); return true;
    }
    // A reset during the asynchronous comparison must not grant a session with the new credential's generation.
    if ("passwordVersion" in verified && passwords.version(verified.email) !== verified.passwordVersion) {
      sessions.noteFailure(source); json(res, 401, { error: "email or password is incorrect" }); return true;
    }
    const scopes = allowedScopes(verified.email, deps.allow());
    if (!scopes) { sessions.noteFailure(source); json(res, 401, { error: "sign-in is no longer allowed" }); return true; }
    sessions.clearFailures(source);
    const label = typeof body?.label === "string" ? body.label : "";
    const issued = sessions.issue({ label: label.trim() || labelFromUserAgent(req.headers["user-agent"]), scopes, userId: verified.userId, email: verified.email, ...("passwordVersion" in verified ? { passwordVersion: verified.passwordVersion } : {}) });
    const secure = requestOrigin(req)?.startsWith("https://") === true;
    res.setHeader("set-cookie", serializeSessionCookie(deps.cookieName, issued.token, { secure, maxAgeSeconds: cookieMaxAgeSeconds(issued.session) }));
    json(res, 200, { session: issued.session, environment: deps.environment() });
    return true;
  };
}
