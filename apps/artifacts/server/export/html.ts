import { BOT_HTML_CSP } from "../../../../shared/app-frame/csp.ts";
import { blockDeclarativeShadowRoots, buildSrcdoc, publishedBotHtml } from "../../../../shared/app-frame/document.ts";
import { jsxPublishedHtml } from "../../../../shared/app-frame/jsx-page.ts";
import { compileJsxPage } from "../../../../server/jsx-compile.ts";

export const EXPORT_RTC_GUARD_LABEL = "an artifact";

/**
 * An app as one file that opens on its own: the frame's CSP kept as a meta tag first, the WebRTC guard before any of
 * the app's scripts, `window.dusk` a quiet stub, and a JSX app compiled ahead so the file needs no compiler.
 */
export function standaloneHtml(input: { format: "html" | "jsx"; source: string; title: string }): string {
  if (input.format === "html") return buildSrcdoc({ html: publishedBotHtml(blockDeclarativeShadowRoots(input.source)), csp: BOT_HTML_CSP, rtcGuard: EXPORT_RTC_GUARD_LABEL });
  const compiled = compileJsxPage(input.source);
  if (!compiled.ok) throw new Error(compiled.error);
  return buildSrcdoc({ html: jsxPublishedHtml({ title: input.title, compiled: compiled.code }), csp: BOT_HTML_CSP, rtcGuard: EXPORT_RTC_GUARD_LABEL });
}
