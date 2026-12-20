import path from "node:path";

const PRELOADS = new Set(["--import", "--require", "-r", "--loader", "--experimental-loader"]);

/** an absolute path or a file: URL resolves the same from any working directory; a relative path or a package name does not */
const resolvesAnywhere = (specifier) => specifier.startsWith("file:") || path.win32.isAbsolute(specifier) || path.posix.isAbsolute(specifier);

/** NODE_OPTIONS split the way Node does: on spaces, with double quotes grouping and backslash escaping inside them */
export function splitNodeOptions(value) {
  const out = [];
  let token = "", quoted = false, started = false;
  for (let i = 0; i < value.length; i++) {
    const char = value[i];
    if (quoted && char === "\\" && i + 1 < value.length) { token += value[++i]; continue; }
    if (char === "\"") { quoted = !quoted; started = true; continue; }
    if (!quoted && /\s/.test(char)) { if (started) out.push(token); token = ""; started = false; continue; }
    token += char; started = true;
  }
  if (started) out.push(token);
  return out;
}

const quote = (token) => /[\s"\\]/.test(token) || token === "" ? `"${token.replace(/[\\"]/g, "\\$&")}"` : token;

/**
 * the environment for one of our own node children without the module preloads (`--import`, `--require`, `--loader`) a
 * NODE_OPTIONS set for the person's own tools may carry as a relative path or a package name: Node resolves those against
 * the working directory (a Windows login item starts in C:\Windows\System32) and the child stops before it runs a line of
 * ours. a preload by absolute path or file: URL stays (a company proxy agent the CLIs we start need), as do other options.
 */
export function withoutNodePreloads(env) {
  const value = env.NODE_OPTIONS;
  if (typeof value !== "string" || !value.trim()) return env;
  const tokens = splitNodeOptions(value), kept = [];
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i], name = token.split("=", 1)[0];
    if (!PRELOADS.has(name)) { kept.push(token); continue; }
    const joined = token.includes("="), specifier = joined ? token.slice(name.length + 1) : tokens[i + 1] ?? "";
    if (!joined) i++;
    if (resolvesAnywhere(specifier)) kept.push(...(joined ? [token] : [token, specifier]));
  }
  if (kept.length === tokens.length) return env;
  const next = { ...env };
  if (kept.length) next.NODE_OPTIONS = kept.map(quote).join(" "); else delete next.NODE_OPTIONS;
  return next;
}
