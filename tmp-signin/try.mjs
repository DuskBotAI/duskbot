import { ClaudeLoginController } from "../server/drivers/claude-login-auth.ts";
const shape = u => { if (!u) return null; const x = new URL(u); return `${x.host}${x.pathname} back to ${x.searchParams.get("redirect_uri")}`; };
const [cli, wait] = process.argv.slice(2);
const c = new ClaudeLoginController({ cli, environment: () => process.env, ...(wait ? { browserLinkMs: Number(wait) } : {}) }); const at = Date.now();
try { const s = await c.start(); console.log("RESULT", s.phase, "| paste page:", shape(s.authorizationUrl), "| own browser link:", s.loopback ? shape(s.loopback.authorizationUrl) : "NOT CAUGHT", `| ${Date.now() - at} ms`); } catch (e) { console.log("RESULT failed:", e.message); }
await c.cancel().catch(() => {}); process.exit(0);
