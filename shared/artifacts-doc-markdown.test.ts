import { describe, expect, it } from "vitest";
import { docPeek, docText, docToMarkdown, markdownToDoc, wordCount } from "./artifacts-doc-markdown.ts";
import { cleanDoc, isSafeImageSrc, isSafeLink } from "./artifacts-doc-schema.ts";

const CORPUS: Record<string, string> = {
  headings: "# One\n\n## Two\n\n### Three\n\nBody text.\n",
  marks: "Plain **bold** *italic* `code` ~~strike~~ ==mark== [a link](https://dusk.bot/x?y=1) and <u>under</u>.\n",
  nestedLists: "- one\n  - one.a\n    - one.a.i\n- two\n\n1. first\n2. second\n   1. inner\n",
  tasks: "- [ ] open\n- [x] done\n  - [ ] nested\n",
  table: "| Name | Count |\n| --- | --- |\n| Nova | 3 |\n| Quill | 12 |\n",
  code: "```ts\nconst a = 1;\n\nfunction b() {\n  return a;\n}\n```\n\n```\nplain\n```\n",
  quoteAndRule: "> a quote\n> on two lines\n\n---\n\nafter\n",
  callouts: "> [!NOTE]\n> Remember this.\n\n> [!WARNING]\n> Careful.\n>\n> Second paragraph.\n",
  image: "![a chart](https://dusk.bot/chart.png)\n",
  hardBreak: "line one\\\nline two\n",
  unicode: "Héllo wörld, 日本語のテキスト, emoji 🎉, RTL שלום.\n",
};

describe("markdown round trip", () => {
  for (const [name, md] of Object.entries(CORPUS)) {
    it(`keeps ${name} through md -> doc -> md -> doc`, () => {
      const doc = markdownToDoc(md);
      const again = markdownToDoc(docToMarkdown(doc));
      expect(again).toEqual(doc);
    });
  }

  it("maps the corpus to the expected nodes", () => {
    const types = (md: string) => JSON.stringify(markdownToDoc(md)).match(/"type":"(\w+)"/g)?.map((t) => t.slice(8, -1));
    expect(types(CORPUS.headings)).toEqual(expect.arrayContaining(["heading", "paragraph"]));
    expect(types(CORPUS.marks)).toEqual(expect.arrayContaining(["bold", "italic", "code", "strike", "highlight", "link", "underline"]));
    expect(types(CORPUS.tasks)).toEqual(expect.arrayContaining(["taskList", "taskItem"]));
    expect(types(CORPUS.table)).toEqual(expect.arrayContaining(["table", "tableRow", "tableHeader", "tableCell"]));
    expect(types(CORPUS.code)).toContain("codeBlock");
    expect(types(CORPUS.quoteAndRule)).toEqual(expect.arrayContaining(["blockquote", "horizontalRule"]));
    expect(types(CORPUS.hardBreak)).toContain("hardBreak");
    expect(types(CORPUS.image)).toContain("image");
  });

  it("turns GitHub alerts into callouts and back", () => {
    const doc = markdownToDoc(CORPUS.callouts);
    expect(doc.content?.map((n) => [n.type, n.attrs?.tone])).toEqual([
      ["callout", "note"],
      ["callout", "warning"],
    ]);
    expect(docText(doc)).toBe("Remember this.\nCareful.\nSecond paragraph.");
    const md = docToMarkdown(doc);
    expect(md).toContain("> [!NOTE]");
    expect(md).toContain("> [!WARNING]");
  });

  it("keeps the language and the blank lines of code blocks", () => {
    const doc = markdownToDoc(CORPUS.code);
    expect(doc.content?.[0]).toMatchObject({ type: "codeBlock", attrs: { language: "ts" } });
    expect(docToMarkdown(doc)).toContain("const a = 1;\n\nfunction b() {\n  return a;\n}");
  });

  it("keeps every blank line inside a code block, and still one blank line between blocks", () => {
    const md = "Intro\n\n```python\ntext = '''first\n\n\nsecond'''\n```\n\n- item\n\n  ```\n  a\n\n\n  b\n  ```\n";
    const out = docToMarkdown(markdownToDoc(md));
    expect(out).toContain("```python\ntext = '''first\n\n\nsecond'''\n```");
    expect(out).toMatch(/a\n *\n *\n *b/);
    expect(out).not.toMatch(/Intro\n{3,}/);
    expect(docToMarkdown(markdownToDoc(out))).toBe(out);
  });

  it("fences a code block that holds its own fence with a longer one, so it reads back whole", () => {
    const code = "Write a fence like this:\n```js\nlet a = 1;\n```\nand ```` four inline";
    const doc = { type: "doc", content: [
      { type: "codeBlock", attrs: { language: "md" }, content: [{ type: "text", text: code }] },
      { type: "paragraph", content: [{ type: "text", text: "after" }] },
    ] };
    const out = docToMarkdown(doc);
    expect(out).toBe("`````md\n" + code + "\n`````\n\nafter\n");
    const back = markdownToDoc(out);
    expect(back.content?.[0]).toMatchObject({ type: "codeBlock", attrs: { language: "md" }, content: [{ type: "text", text: code }] });
    expect(docToMarkdown(back)).toBe(out);
    expect(docToMarkdown(markdownToDoc("```\nplain\n```\n"))).toBe("```\nplain\n```\n");
  });

  it("exports one blank line between a table and the following paragraph while preserving code spacing", () => {
    const tableAndParagraph = "| a   | b   |\n| --- | --- |\n| 1   | 2   |\n\ntext\n\n";
    const doc = markdownToDoc(tableAndParagraph + "~~~\none\n\n\ntwo");
    expect(docToMarkdown(doc)).toBe(tableAndParagraph + "```\none\n\n\ntwo\n```\n");
  });

  it("reads a soft line break as a space", () => {
    expect(docText(markdownToDoc("one\ntwo"))).toBe("one two");
  });

  it("gives an empty document for empty input", () => {
    expect(markdownToDoc("  \n")).toMatchObject({ type: "doc", content: [{ type: "paragraph" }] });
    expect(markdownToDoc("  \n").content).toHaveLength(1);
  });

  it("refuses markdown over the size cap", () => {
    expect(() => markdownToDoc("a".repeat(4 * 1024 * 1024 + 1))).toThrow(/too large/);
  });
});

describe("unsafe content", () => {
  it("drops script links and keeps the text", () => {
    const doc = markdownToDoc("[click](javascript:alert(1)) [ok](https://dusk.bot)");
    const json = JSON.stringify(doc);
    expect(json).not.toContain("javascript:");
    expect(json).toContain("https://dusk.bot");
    expect(docText(doc)).toBe("click ok");
  });

  it("keeps raw HTML as text, never as nodes", () => {
    const doc = markdownToDoc("<script>alert(1)</script><img src=x onerror=alert(1)>");
    expect(JSON.stringify(doc)).not.toMatch(/"type":"(image|html)"/);
  });

  it("drops images that are not https or small base64 rasters", () => {
    expect(isSafeImageSrc("https://dusk.bot/a.png")).toBe(true);
    expect(isSafeImageSrc("http://dusk.bot/a.png")).toBe(false);
    expect(isSafeImageSrc("data:image/png;base64,iVBORw0KGgo=")).toBe(true);
    expect(isSafeImageSrc("data:image/svg+xml;base64,PHN2Zz4=")).toBe(false);
    expect(isSafeImageSrc(`data:image/png;base64,${"A".repeat(1.5 * 1024 * 1024)}`)).toBe(false);
    const doc = cleanDoc({ type: "doc", content: [{ type: "table", content: [{ type: "tableRow", content: [{ type: "tableCell", content: [{ type: "image", attrs: { src: "javascript:x" } }] }] }] }] });
    expect(JSON.stringify(doc)).not.toContain("javascript");
  });

  it("refuses JSON that is not a document of this schema", () => {
    expect(() => cleanDoc({ type: "doc", content: [{ type: "iframe" }] })).toThrow();
    expect(() => cleanDoc({ type: "paragraph" })).toThrow();
    expect(() => cleanDoc(null)).toThrow();
  });

  it("accepts only http, https and mailto links", () => {
    expect(isSafeLink("https://a.b")).toBe(true);
    expect(isSafeLink("mailto:a@b.test")).toBe(true);
    expect(isSafeLink("data:text/html,x")).toBe(false);
    expect(isSafeLink("vbscript:x")).toBe(false);
  });
});

describe("text helpers", () => {
  it("counts words across scripts", () => {
    expect(wordCount("Hello, world! It's dusk-bot 2026.")).toBe(5);
    expect(wordCount("")).toBe(0);
  });

  it("peeks the first lines", () => {
    expect(docPeek(markdownToDoc("# Title\n\n- a\n- b\n\nbody"), 3)).toEqual(["Title", "a", "b"]);
  });
});
