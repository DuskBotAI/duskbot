import { describe, expect, it } from "vitest";

import { BOT_HTML_CSP } from "../../../shared/app-frame/csp.ts";
import { buildSrcdoc, stripDocumentPreamble } from "../../../shared/app-frame/document.ts";
import { jsxPageHtml } from "../../../shared/app-frame/jsx-page.ts";
import type { ShimLoad } from "../../../shared/artifacts-bridge.ts";
import { ARTIFACT_INNER_CSP, shimConfig, shimCsp, shimHeaders, shimHtml, shimScript, srcdocTemplates } from "./shim-page.ts";
import { fillSrcdoc } from "./shim.ts";
import { sdkMain } from "./sdk.ts";
import { bridgeKit } from "./protocol.ts";

const PARENTS = ["https://artifacts.dusk.bot", "https://artifacts-preview.dusk.bot"];

const loadOf = (over: Partial<ShimLoad>): ShimLoad => ({ t: "load", v: 1, kind: "app", format: "html", source: "", title: "T", theme: "dark", caps: ["user"], user: null, ...over });

describe("the shim's policy", () => {
  it("is the spec's policy byte for byte", () => {
    expect(shimCsp(PARENTS)).toBe(
      "default-src 'none'; " +
      "script-src 'unsafe-inline' 'unsafe-eval' 'wasm-unsafe-eval' https://cdnjs.cloudflare.com https://cdn.jsdelivr.net https://unpkg.com; " +
      "style-src 'unsafe-inline' https://cdnjs.cloudflare.com https://cdn.jsdelivr.net https://unpkg.com https://fonts.googleapis.com; " +
      "font-src data: https://cdnjs.cloudflare.com https://cdn.jsdelivr.net https://unpkg.com https://fonts.gstatic.com; " +
      "img-src data: blob: https://cdnjs.cloudflare.com https://cdn.jsdelivr.net https://unpkg.com; " +
      "media-src data: blob:; " +
      "connect-src https://cdnjs.cloudflare.com https://cdn.jsdelivr.net https://unpkg.com; " +
      "worker-src blob:; frame-src 'none'; child-src blob:; object-src 'none'; base-uri 'none'; form-action 'none'; manifest-src 'none'; " +
      "webrtc 'block'; frame-ancestors https://artifacts.dusk.bot https://artifacts-preview.dusk.bot",
    );
  });

  it("names exactly the parent allowlist in frame-ancestors, and no 'self' anywhere", () => {
    const directives = Object.fromEntries(shimCsp(PARENTS).split("; ").map((part) => [part.split(" ")[0], part.split(" ").slice(1)]));
    expect(directives["frame-ancestors"]).toEqual(PARENTS);
    expect(directives["form-action"]).toEqual(["'none'"]);
    expect(directives["webrtc"]).toEqual(["'block'"]);
    expect(shimCsp(PARENTS)).not.toContain("'self'");
  });

  it("puts the bot-HTML policy with webrtc 'block' first in every srcdoc, with no 'self'", () => {
    expect(ARTIFACT_INNER_CSP).toBe(BOT_HTML_CSP);
    expect(ARTIFACT_INNER_CSP).toContain("webrtc 'block'");
    expect(ARTIFACT_INNER_CSP).toContain("form-action 'none'");
    expect(ARTIFACT_INNER_CSP).not.toContain("'self'");
    const templates = srcdocTemplates();
    for (const parts of [templates.html, templates.jsx]) {
      expect(String(parts[0]).startsWith(`<!DOCTYPE html><meta http-equiv="Content-Security-Policy" content="${BOT_HTML_CSP.replace(/'/g, "'")}">`)).toBe(true);
    }
  });

  it("sends the other headers the user-content host must send", () => {
    expect(shimHeaders(PARENTS)).toMatchObject({
      "x-content-type-options": "nosniff",
      "referrer-policy": "no-referrer",
      "x-robots-tag": "noindex, nofollow, noarchive",
      "cache-control": "no-store",
      "content-type": "text/html; charset=utf-8",
      "permissions-policy": "camera=(), microphone=(), geolocation=(), usb=(), serial=(), hid=(), bluetooth=(), payment=(), display-capture=(), publickey-credentials-get=(), clipboard-read=(), clipboard-write=(), fullscreen=()",
    });
  });
});

describe("the artifact's srcdoc", () => {
  const strip = stripDocumentPreamble;
  const templates = srcdocTemplates();
  const sdk = (load: ShimLoad) => `<script>(${sdkMain.toString()})(${JSON.stringify({ v: 1, caps: load.caps, user: load.user, theme: load.theme, downloadBytes: 1 }).replace(/</g, "\\u003c")}, window);</script>`;

  it("is what buildSrcdoc and jsxPageHtml make, for html and jsx, whatever the title and source hold", () => {
    const corpus = [
      "<p>hi</p>", "<!DOCTYPE html><html><head><title>x</title></head><body>hi</body></html>", "﻿  <!-- c --><?xml x?><p>a</p>",
      "</script><script>alert(1)</script>", "titleJson sourceRaw", "a b c", "<template shadowrootmode=\"open\"><b>x</b></template>",
      "export default function App() { return <div>{\"</script>\"}</div>; }", "",
    ];
    const titles = ["Plain", "</title><script>alert(1)</script>", "\"quotes\" & <angles>", "init", ""];
    for (const source of corpus) for (const title of titles) {
      const html = loadOf({ format: "html", source, title });
      expect(fillSrcdoc(templates.html, html, 1, strip)).toBe(buildSrcdoc({ html: `${sdk(html)}${strip(source).replace(/shadowrootmode/gi, "data-blocked-shadowrootmode")}`, csp: BOT_HTML_CSP, rtcGuard: "an artifact" }));
      const jsx = loadOf({ format: "jsx", source, title });
      expect(fillSrcdoc(templates.jsx, jsx, 1, strip)).toBe(buildSrcdoc({ html: `${sdk(jsx)}${strip(jsxPageHtml({ title, source }))}`, csp: BOT_HTML_CSP, rtcGuard: "an artifact" }));
    }
  });

  it("parses no declarative shadow root from an html artifact", () => {
    const out = fillSrcdoc(templates.html, loadOf({ source: "<div><template SHADOWROOTMODE=closed><iframe></iframe></template></div>" }), 1, strip);
    expect(out).not.toMatch(/<template[^>]*\sshadowrootmode/i);
    expect(out).toContain("<template data-blocked-shadowrootmode=closed>");
  });
});

describe("the shim page", () => {
  const page = shimHtml({ parents: PARENTS, mode: "opaque" });

  it("holds no token, cookie name or session value", () => {
    const srcdocs = [loadOf({}), loadOf({ format: "jsx" })].map((load) => fillSrcdoc(srcdocTemplates()[load.format], load, 1, stripDocumentPreamble));
    for (const text of [page, ...srcdocs]) {
      for (const secret of ["dusk_ar_", "__Host-dusk_art", "dusk_art_state", "x-dusk-art-csrf", "omc_", "dusk_xx_", "live-token", "liveToken", "Authorization", "Bearer", "document.cookie ="]) {
        expect(text, secret).not.toContain(secret);
      }
    }
  });

  it("carries its scripts as code that runs: no </script or <!-- inside, and every part parses", () => {
    const script = shimScript(shimConfig({ parents: PARENTS, mode: "site" }));
    expect(script).not.toMatch(/<\/script|<!--/i);
    expect(() => new Function(script)).not.toThrow();
    for (const fn of [sdkMain, fillSrcdoc, bridgeKit, stripDocumentPreamble]) expect(() => new Function(`return (${fn.toString()})`)).not.toThrow();
    expect(sdkMain.toString()).not.toMatch(/<\/script|<!--/i);
    // the escaped copy still reads "<!--" at run time
    const strip = new Function(`"use strict"; return (${stripDocumentPreamble.toString().replace(/<!--/g, "<\\!--")})`)() as (html: string) => string;
    expect(strip("<!-- x --><p>a</p>")).toBe("<p>a</p>");
    expect(page.match(/<script>/g)).toHaveLength(1);
  });

  it("names the parents it trusts and the inner sandbox, and nothing about the session", () => {
    const config = shimConfig({ parents: PARENTS, mode: "opaque" });
    expect(config.parents).toEqual(PARENTS);
    expect(config.sandbox).toBe("allow-scripts allow-forms");
    expect(config.allow).toBe("fullscreen 'none'; clipboard-write 'none'");
    expect(Object.keys(config).sort()).toEqual(["allow", "hello", "limits", "mode", "parents", "portType", "sandbox", "templates"]);
  });
});
