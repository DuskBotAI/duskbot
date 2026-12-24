// Loaded into the sandbox server with --import: its fetch calls to MiniMax's hosts go to the fake at
// DUSK_EVAL_FAKE_MINIMAX (loopback only), with the host it meant in x-fake-host. Every other request is untouched.
const target = process.env.DUSK_EVAL_FAKE_MINIMAX ?? "";
const HOSTS = new Set(["api.minimax.io", "api.minimax.cn", "api.minimaxi.com"]);
if (/^http:\/\/127\.0\.0\.1:\d+$/.test(target)) {
  const real = globalThis.fetch;
  globalThis.fetch = (input, init) => {
    const url = new URL(typeof input === "string" || input instanceof URL ? String(input) : input.url);
    if (!HOSTS.has(url.host)) return real(input, init);
    const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
    headers.set("x-fake-host", url.host);
    return real(`${target}${url.pathname}${url.search}`, { ...init, headers, ...(input instanceof Request && !init?.body ? { method: input.method, body: input.body, duplex: "half" } : {}) });
  };
}
