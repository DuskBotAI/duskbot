import { describe, expect, it } from "vitest";
import type { JSONContent as PmNode } from "@tiptap/core";
import { markdownToDoc } from "../../../../shared/artifacts-doc-markdown.ts";
import { pmToDocx } from "./docx.ts";
import { standaloneHtml } from "./html.ts";
import { rtcGuardScript } from "../../../../shared/app-frame/rtc-guard.ts";
import { unzip } from "../test-harness.ts";

const t = (text: string, marks?: string[]): PmNode => ({ type: "text", text, ...(marks ? { marks: marks.map(type => ({ type })) } : {}) });
const p = (...content: PmNode[]): PmNode => ({ type: "paragraph", content });
const DOC: PmNode = { type: "doc", content: [
  { type: "heading", attrs: { level: 1 }, content: [t("Launch plan")] },
  p(t("Ship "), t("fast", ["bold"]), t(" and "), t("safe", ["italic"]), t(", read "), { type: "text", text: "the docs", marks: [{ type: "link", attrs: { href: "https://dusk.bot/docs" } }] }, t(".")),
  { type: "heading", attrs: { level: 2 }, content: [t("Steps")] },
  { type: "orderedList", attrs: { start: 1 }, content: [
    { type: "listItem", content: [p(t("Build")), { type: "bulletList", content: [{ type: "listItem", content: [p(t("tests"))] }] }] },
    { type: "listItem", content: [p(t("Deploy"))] },
  ] },
  { type: "taskList", content: [{ type: "taskItem", attrs: { checked: true }, content: [p(t("Write the plan"))] }, { type: "taskItem", attrs: { checked: false }, content: [p(t("Review"))] }] },
  { type: "codeBlock", attrs: { language: "ts" }, content: [t("const a = 1;\nconsole.log(a);")] },
  { type: "table", content: [
    { type: "tableRow", content: [{ type: "tableHeader", content: [p(t("Name"))] }, { type: "tableHeader", content: [p(t("Owner"))] }] },
    { type: "tableRow", content: [{ type: "tableCell", content: [p(t("Docs"))] }, { type: "tableCell", content: [p(t("Ana | Bo"))] }] },
  ] },
  { type: "blockquote", content: [p(t("Quote"))] },
  { type: "horizontalRule" },
  p(t("inline "), t("code`tick", ["code"])),
] };

describe("doc export", () => {
  it("writes a Word file from what the shared Markdown reader makes, callouts and tasks included", () => {
    const pm = markdownToDoc("# Plan\n\n> [!WARNING]\n> Careful now\n\n- [x] done\n- [ ] todo\n\n| a | b |\n| --- | --- |\n| 1 | 2 |\n");
    const document = unzip(pmToDocx(pm, "Plan")).get("word/document.xml")!.toString();
    expect(document).toContain(`<w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t xml:space="preserve">Plan</w:t>`);
    expect(document).toContain("Careful now");
    expect(document).toContain("\u2611 ");
    expect(document).toContain("<w:tbl>");
  });

  it("writes a Word file whose document holds the headings, list numbering and the table", () => {
    const files = unzip(pmToDocx(DOC, "Launch plan"));
    expect([...files.keys()]).toEqual(expect.arrayContaining(["[Content_Types].xml", "word/document.xml", "word/styles.xml", "word/numbering.xml", "word/_rels/document.xml.rels"]));
    const document = files.get("word/document.xml")!.toString();
    expect(document).toContain(`<w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t xml:space="preserve">Launch plan</w:t>`);
    expect(document).toContain(`<w:pStyle w:val="Heading2"/>`);
    expect(document).toMatch(/<w:numPr><w:ilvl w:val="0"\/><w:numId w:val="1"\/><\/w:numPr><\/w:pPr><w:r><w:t xml:space="preserve">Build/);
    expect(document).toMatch(/<w:numPr><w:ilvl w:val="1"\/><w:numId w:val="2"\/><\/w:numPr><\/w:pPr><w:r><w:t xml:space="preserve">tests/);
    expect(document).toContain("<w:tbl>");
    expect(document).toContain("Ana | Bo");
    expect(document).toContain("☑ ");
    expect(document).toContain(`<w:hyperlink r:id="rIdLink1">`);
    expect(files.get("word/_rels/document.xml.rels")!.toString()).toContain(`Target="https://dusk.bot/docs" TargetMode="External"`);
    const numbering = files.get("word/numbering.xml")!.toString();
    expect(numbering).toContain(`<w:num w:numId="1"><w:abstractNumId w:val="1"/>`);
    expect(numbering).toContain(`<w:num w:numId="2"><w:abstractNumId w:val="0"/>`);
    expect(numbering).toContain(`<w:numFmt w:val="decimal"/>`);
  });

  it("embeds an inline PNG at its own size and escapes text", () => {
    const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAIAAAADCAYAAAC56t6BAAAAEUlEQVR4nGP8z8Dwn4EBCgAeBAH/3T7d+QAAAABJRU5ErkJggg==", "base64");
    const files = unzip(pmToDocx({ type: "doc", content: [p({ type: "image", attrs: { src: `data:image/png;base64,${png.toString("base64")}`, alt: "dot" } }), p(t("<b>&\u0001"))] }));
    expect(files.get("word/media/image1.png")!.equals(png)).toBe(true);
    const document = files.get("word/document.xml")!.toString();
    expect(document).toContain(`<wp:extent cx="${2 * 9525}" cy="${3 * 9525}"/>`);
    expect(document).toContain("&lt;b&gt;&amp;");
    expect(document).not.toContain("\u0001");
  });
});

describe("app export", () => {
  it("keeps the frame's CSP first and stubs window.dusk", () => {
    const html = standaloneHtml({ format: "html", source: "<!doctype html><h1>Hi</h1>", title: "Hi" });
    expect(html.startsWith(`<!DOCTYPE html><meta http-equiv="Content-Security-Policy" content="default-src 'none'`)).toBe(true);
    expect(html).toContain("window.dusk=");
    expect(html).toContain("<h1>Hi</h1>");
  });
  it("compiles JSX ahead, so the file needs no compiler, and refuses source that cannot compile", () => {
    const html = standaloneHtml({ format: "jsx", source: "export default function A() { return <p>ok</p>; }", title: "A" });
    expect(html).toContain("window.__duskPage=function(require,module,exports)");
    expect(() => standaloneHtml({ format: "jsx", source: "export default () => <p>", title: "A" })).toThrow(/jsx: line/);
  });
  it("runs the WebRTC guard before any other script, and parses no declarative shadow root", () => {
    const guard = rtcGuardScript("an artifact");
    for (const format of ["html", "jsx"] as const) {
      const source = format === "html" ? "<script>new RTCPeerConnection()</script><template shadowrootmode=\"open\"><iframe></iframe></template>" : "export default function A() { return <p>ok</p>; }";
      const html = standaloneHtml({ format, source, title: "A" });
      const first = html.search(/<script/i);
      expect(html.indexOf("Content-Security-Policy")).toBeLessThan(first);
      expect(html.slice(first, first + guard.length), format).toBe(guard);
      if (format === "html") {
        expect(html).not.toContain("<template shadowrootmode");
        expect(html).toContain("<template data-blocked-shadowrootmode=\"open\">");
      }
    }
  });
});
