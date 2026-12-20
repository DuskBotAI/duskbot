const PRELOADS = new Set(["--import", "--require", "-r", "--loader", "--experimental-loader"]);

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
 * NODE_OPTIONS set for the person's own tools may carry: Node resolves a relative one against the working directory (a
 * Windows login item starts in C:\Windows\System32) and the child stops before it runs a line of ours. other options stay.
 */
export function withoutNodePreloads(env) {
  const value = env.NODE_OPTIONS;
  if (typeof value !== "string" || !value.trim()) return env;
  const tokens = splitNodeOptions(value), kept = [];
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i], name = token.split("=", 1)[0];
    if (!PRELOADS.has(name)) { kept.push(token); continue; }
    if (!token.includes("=")) i++;
  }
  if (kept.length === tokens.length) return env;
  const next = { ...env };
  if (kept.length) next.NODE_OPTIONS = kept.map(quote).join(" "); else delete next.NODE_OPTIONS;
  return next;
}
