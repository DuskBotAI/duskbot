// No byte of app content precedes the CSP meta. A leading BOM, whitespace, comments, bogus comments
// (`<?xml …?>`, `<![CDATA[…]>`) and the app's own doctype are stripped first; the rest follows the meta,
// which already sits in the head the parser opened for it.
import { LEGACY } from "../../electron/legacy-names.mjs";
import type { AppCan, AppDocument, AppToolDefinition, AppToolResult } from "../app.ts";
import { BOT_HTML_CSP, BOT_HTML_NETWORK, folderPageCsp, folderPageNetwork, mcpAppCsp } from "./csp.ts";
import { APP_HELPER_SOURCE, APP_THEME_STYLE } from "./helper.ts";
import { jsxPageHtml } from "./jsx-page.ts";
import { APP_POINT_SOURCE } from "./point.ts";
import { rtcGuardScript } from "./rtc-guard.ts";

export const CSP_META_PREFIX = "<!DOCTYPE html><meta http-equiv=\"Content-Security-Policy\" content=\"";

function escapeAttribute(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** Security: a declarative shadow root would hide a frame from the WebRTC guard, so a page beside it never parses one. */
export function blockDeclarativeShadowRoots(html: string): string {
  return html.replace(/shadowrootmode/gi, "data-blocked-shadowrootmode");
}

/** An unterminated comment swallows the rest, as a browser's parser would. */
export function stripDocumentPreamble(html: string): string {
  let rest = html;
  for (;;) {
    const before = rest;
    rest = rest.replace(/^[﻿\s]+/, "");
    if (rest.startsWith("<!--")) {
      const end = rest.indexOf("-->", 4);
      rest = end === -1 ? "" : rest.slice(end + 3);
    } else if (/^<[!?]/.test(rest)) {
      const end = rest.indexOf(">");
      rest = end === -1 ? "" : rest.slice(end + 1);
    }
    if (rest === before) return rest;
  }
}

/** `base`: where a folder page's relative URLs resolve, ahead of anything of the page's. `rtcGuard`: the page's name in
 * the WebRTC guard's console warning; the guard runs before any other script. */
export function buildSrcdoc(input: { html: string; csp: string; botHelper?: boolean; base?: string; rtcGuard?: string }): string {
  const head = `${CSP_META_PREFIX}${escapeAttribute(input.csp)}">`;
  const guard = input.rtcGuard ? rtcGuardScript(input.rtcGuard) : "";
  const helper = input.botHelper ? `<style>${APP_THEME_STYLE}</style><script>${APP_HELPER_SOURCE}</script><script>${APP_POINT_SOURCE}</script>` : "";
  const base = input.base ? `<base href="${escapeAttribute(input.base)}">` : "";
  return `${head}${base}${guard}${helper}${stripDocumentPreamble(input.html)}`;
}

/** What the WebRTC guard calls a chat app (a bot's page or an MCP app). */
export const APP_RTC_GUARD_LABEL = "an app";

/** `window.dusk` on a published page, where no chat answers it: send and setContext do nothing, open opens a tab. */
const PUBLISHED_DUSK = "window.dusk={theme:matchMedia(\"(prefers-color-scheme: dark)\").matches?\"dark\":\"light\"," +
  "send:function(){return Promise.resolve()},setContext:function(){return Promise.resolve()}," +
  "open:function(u){window.open(String(u),\"_blank\",\"noopener\");return Promise.resolve()}};" +
  `window[${JSON.stringify(LEGACY.short)}]=window.dusk;`;

/** A bot's HTML page as a published page serves it: the theme colours the chat would give it, and a quiet dusk. */
export function publishedBotHtml(html: string): string {
  return `<!DOCTYPE html><style>${APP_THEME_STYLE}</style><script>${PUBLISHED_DUSK}</script>${stripDocumentPreamble(html)}`;
}

export const BOT_HTML_CAN: AppCan = { serverTools: false, serverResources: false, message: true, openLinks: true, modelContext: true };

/** `format: "jsx"`: `html` is a React component file, served inside the page shell. `files`: a folder page, whose
 * other files load from that folder URL (the token route's, ending in "/"). */
export function botHtmlDocument(input: { messageId: string; rev: number; html: string; format?: "jsx"; title?: string; files?: string }): AppDocument {
  const html = input.format === "jsx" ? jsxPageHtml({ title: input.title ?? "Page", source: input.html }) : input.html;
  const csp = input.files ? folderPageCsp(input.files) : BOT_HTML_CSP;
  const network = input.files ? folderPageNetwork(input.files) : BOT_HTML_NETWORK;
  return {
    v: 1,
    messageId: input.messageId,
    rev: input.rev,
    srcdoc: buildSrcdoc({ html: blockDeclarativeShadowRoots(html), csp, botHelper: true, rtcGuard: APP_RTC_GUARD_LABEL, ...(input.files ? { base: input.files } : {}) }),
    csp,
    network: { connect: [...network.connect], resources: [...network.resources] },
    can: { ...BOT_HTML_CAN },
  };
}

export function mcpAppDocument(input: {
  messageId: string;
  rev: number;
  html: string;
  network: { connect: string[]; resources: string[] };
  tool: AppToolDefinition;
  toolInput?: Record<string, unknown>;
  toolResult?: AppToolResult;
  can: AppCan;
  blocked?: AppDocument["blocked"];
}): AppDocument {
  const network = { connect: [...input.network.connect], resources: [...input.network.resources] };
  const csp = mcpAppCsp(network);
  return {
    v: 1,
    messageId: input.messageId,
    rev: input.rev,
    srcdoc: buildSrcdoc({ html: blockDeclarativeShadowRoots(input.html), csp, rtcGuard: APP_RTC_GUARD_LABEL }),
    csp,
    network,
    tool: input.tool,
    ...(input.toolInput ? { toolInput: input.toolInput } : {}),
    ...(input.toolResult ? { toolResult: input.toolResult } : {}),
    can: { ...input.can },
    ...(input.blocked ? { blocked: input.blocked } : {}),
  };
}
