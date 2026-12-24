// The shim page and its response headers. The page holds no user content: the artifact arrives over the MessagePort.
import { BOT_HTML_CDNS, BOT_HTML_CSP, WEBRTC_BLOCK } from "../../../shared/app-frame/csp.ts";
import { buildSrcdoc, stripDocumentPreamble } from "../../../shared/app-frame/document.ts";
import { jsxPageHtml } from "../../../shared/app-frame/jsx-page.ts";
import { ARTIFACT_BRIDGE_LIMITS, ARTIFACT_INNER_ALLOW, ARTIFACT_SANDBOX, bridgeKit, SHIM_HELLO, SHIM_PORT, type UsercontentMode } from "./protocol.ts";
import { sdkMain } from "./sdk.ts";
import { fillSrcdoc, shimMain, type ShimConfig, type SrcdocPart, type SrcdocSlot } from "./shim.ts";

/** The artifact's own policy, first in its srcdoc. No `'self'`: its origin is opaque. */
export const ARTIFACT_INNER_CSP = BOT_HTML_CSP;

/** The shim's response policy. An about:srcdoc child inherits its creator's policy container, so this also binds the
 * artifact, and both policies apply. */
export function shimCsp(parents: readonly string[]): string {
  const cdns = BOT_HTML_CDNS.join(" ");
  return [
    "default-src 'none'",
    `script-src 'unsafe-inline' 'unsafe-eval' 'wasm-unsafe-eval' ${cdns}`,
    `style-src 'unsafe-inline' ${cdns} https://fonts.googleapis.com`,
    `font-src data: ${cdns} https://fonts.gstatic.com`,
    `img-src data: blob: ${cdns}`,
    "media-src data: blob:",
    `connect-src ${cdns}`,
    "worker-src blob:",
    "frame-src 'none'",
    "child-src blob:",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
    "manifest-src 'none'",
    WEBRTC_BLOCK,
    `frame-ancestors ${parents.join(" ")}`,
  ].join("; ");
}

export const USERCONTENT_PERMISSIONS = "camera=(), microphone=(), geolocation=(), usb=(), serial=(), hid=(), bluetooth=(), payment=(), " +
  "display-capture=(), publickey-credentials-get=(), clipboard-read=(), clipboard-write=(), fullscreen=()";

const COMMON_HEADERS = {
  "x-content-type-options": "nosniff",
  "referrer-policy": "no-referrer",
  "permissions-policy": USERCONTENT_PERMISSIONS,
  "x-robots-tag": "noindex, nofollow, noarchive",
} as const;

export function shimHeaders(parents: readonly string[]): Record<string, string> {
  return { ...COMMON_HEADERS, "content-type": "text/html; charset=utf-8", "content-security-policy": shimCsp(parents), "cache-control": "no-store" };
}

export function plainHeaders(cache: string): Record<string, string> {
  return { ...COMMON_HEADERS, "content-type": "text/plain; charset=utf-8", "content-security-policy": "default-src 'none'; frame-ancestors 'none'", "cache-control": cache };
}

// private-use characters cannot come from a template's own text, so they mark where a load's values go
const MARK = (slot: SrcdocSlot) => `${slot}`;
const SLOT_PATTERN = /(init|titleJson|titleHtml|sourceJson|sourceRaw)/g;

function parts(template: string): SrcdocPart[] {
  const out: SrcdocPart[] = [];
  let at = 0;
  for (const match of template.matchAll(SLOT_PATTERN)) {
    out.push(template.slice(at, match.index));
    out.push({ slot: match[1] as SrcdocSlot });
    at = match.index! + match[0].length;
  }
  out.push(template.slice(at));
  return out.filter((part) => part !== "");
}

function sdkTag(): string {
  return `<script>(${sdkMain.toString()})(${MARK("init")}, window);</script>`;
}

/** buildSrcdoc and jsxPageHtml, run once with markers where each load's values go. JSON-quoted markers stand for a
 * JSON value, bare ones for HTML text. */
export function srcdocTemplates(): { html: SrcdocPart[]; jsx: SrcdocPart[] } {
  const quoted = (template: string) => template
    .replaceAll(JSON.stringify(MARK("titleJson")), MARK("titleJson"))
    .replaceAll(JSON.stringify(MARK("sourceJson")), MARK("sourceJson"));
  const html = buildSrcdoc({ html: `${sdkTag()}${MARK("sourceRaw")}`, csp: ARTIFACT_INNER_CSP, rtcGuard: "an artifact" });
  const jsxShell = jsxPageHtml({ title: MARK("titleJson"), source: MARK("sourceJson") })
    .replace(`<title>${MARK("titleJson")}</title>`, `<title>${MARK("titleHtml")}</title>`);
  const jsx = buildSrcdoc({ html: `${sdkTag()}${stripDocumentPreamble(jsxShell)}`, csp: ARTIFACT_INNER_CSP, rtcGuard: "an artifact" });
  return { html: parts(html), jsx: parts(quoted(jsx)) };
}

function scriptJson(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}

export function shimConfig(input: { parents: readonly string[]; mode: UsercontentMode }): ShimConfig {
  return {
    parents: [...input.parents],
    mode: input.mode,
    limits: ARTIFACT_BRIDGE_LIMITS,
    templates: srcdocTemplates(),
    sandbox: ARTIFACT_SANDBOX.inner,
    allow: ARTIFACT_INNER_ALLOW,
    hello: SHIM_HELLO,
    portType: SHIM_PORT,
  };
}

/** The script the shim page runs. Each function is self-contained, so its source text is the code that runs. */
export function shimScript(config: ShimConfig): string {
  return [
    "(function () {",
    "\"use strict\";",
    `var config = ${scriptJson(config)};`,
    `var kit = (${bridgeKit.toString()})(config.limits);`,
    `var strip = (${stripDocumentPreamble.toString()});`,
    `var fill = (${fillSrcdoc.toString()});`,
    `(${shimMain.toString()})(config, window, kit, function (parts, load) { return fill(parts, load, config.limits.downloadBytes, strip); });`,
    "})();",
  ].join("\n").replace(/<!--/g, "<\\!--").replace(/<\/(script)/gi, "<\\/$1");
}

export function shimHtml(input: { parents: readonly string[]; mode: UsercontentMode }): string {
  return [
    "<!DOCTYPE html><html lang=\"en\"><head><meta charset=\"utf-8\"><meta name=\"referrer\" content=\"no-referrer\">",
    "<title>dusk bot artifact</title>",
    "<style>html,body{margin:0;height:100%;background:transparent;overflow:hidden}iframe{display:block;border:0;width:100%;height:100%}</style>",
    `</head><body><script>${shimScript(shimConfig(input))}</script></body></html>`,
  ].join("");
}

export const USERCONTENT_ROBOTS = "User-agent: *\nDisallow: /\n";
