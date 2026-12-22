// privacy: a report carries an error's type, message and stack, the page's path, a build label and the os family; the
// service scrubs every field again. never a body, a cookie or anything a person typed outside the message.
const MAX_PER_LOAD = 5;
declare const __APP_VERSION__: string | undefined;
const build = typeof __APP_VERSION__ === "string" ? __APP_VERSION__ : "dev";

function osFamily(agent: string): string {
  if (/iphone|ipad|ios/i.test(agent)) return "ios";
  if (/android/i.test(agent)) return "android";
  if (/mac os|macintosh/i.test(agent)) return "macos";
  if (/windows/i.test(agent)) return "windows";
  if (/linux|cros/i.test(agent)) return "linux";
  return "other";
}

/** the script each stack line names (v8 `at f (url:1:2)`, webkit `f@url:1:2`) */
function stackFiles(stack: string): string[] {
  const files: string[] = [];
  for (const line of stack.split("\n")) {
    const match = /^\s*at (?:.+? \()?(.+?):\d+:\d+\)?\s*$/.exec(line) ?? /^\s*.*?@(.+?):\d+:\d+\s*$/.exec(line);
    if (match) files.push(match[1]!);
  }
  return files;
}

/** every script the stack names came from somewhere else: an extension, a userscript, an injected wallet. our page's
 *  own code is always served from its origin */
export function foreignStack(stack: string, origin: string): boolean {
  if (!origin || origin === "null") return false;
  const files = stackFiles(stack);
  return files.length > 0 && files.every(file => !file.startsWith(`${origin}/`));
}

/** an abort is always asked for (a page left, a poll stopped, a request replaced), so it never is a failure anyone saw */
const isAbort = (error: unknown) => typeof error === "object" && error !== null && (error as { name?: unknown }).name === "AbortError";

/** only the kind of a value that is not an error, never its contents */
const kindOf = (value: unknown) => value === null ? "null" : typeof value !== "object" ? typeof value : (value as object).constructor?.name || "object";

/** uncaught errors and rejections (a React render error with no boundary arrives as one) go to POST /v1/errors */
export function reportPageErrors(target: Pick<Window, "addEventListener"> = window, send: typeof fetch = fetch, path = () => location.pathname,
  agent = () => (typeof navigator === "undefined" ? "" : navigator.userAgent), origin = () => (typeof location === "undefined" ? "" : location.origin)) {
  let left = MAX_PER_LOAD;
  const seen = new Set<string>();
  const report = (error: unknown) => {
    if (isAbort(error)) return;
    const err = error instanceof Error ? error : Object.assign(new Error(typeof error === "string" ? error : `non-error rejection (${kindOf(error)})`), { stack: "" });
    const stack = (err.stack ?? "").split("\n").slice(1, 31).join("\n");
    if (foreignStack(stack, origin())) return;
    const key = `${err.name}|${err.message}|${stack.split("\n")[0] ?? ""}`;
    if (seen.has(key) || left <= 0) return;
    seen.add(key);
    left--;
    const page = path();
    void send("/v1/errors", { method: "POST", headers: { "content-type": "application/json" }, credentials: "same-origin", keepalive: true,
      body: JSON.stringify({ source: page.startsWith("/admin") ? "admin" : "web", type: err.name, message: err.message.slice(0, 500), stack: stack.slice(0, 4000),
        path: page.slice(0, 120), version: build, os: osFamily(agent()) }) }).catch(() => {});
  };
  target.addEventListener("error", (event) => report((event as ErrorEvent).error ?? (event as ErrorEvent).message));
  target.addEventListener("unhandledrejection", (event) => report((event as PromiseRejectionEvent).reason));
}
