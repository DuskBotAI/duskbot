import DOMPurify from "dompurify";
import { Marked, type Tokens } from "marked";

const escape = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const marked = new Marked({
  gfm: true,
  breaks: true,
  renderer: {
    code({ text, lang }: Tokens.Code) {
      const language = (lang ?? "").trim().split(/\s+/)[0] ?? "";
      return (
        `<figure class="code"><figcaption><span>${escape(language || "text")}</span>` +
        `<button type="button" class="copy" data-copy>Copy</button></figcaption>` +
        `<pre><code>${escape(text)}</code></pre></figure>`
      );
    },
    table(token: Tokens.Table) {
      const head = token.header.map((cell) => `<th>${this.parser.parseInline(cell.tokens)}</th>`).join("");
      const rows = token.rows
        .map((row) => `<tr>${row.map((cell) => `<td>${this.parser.parseInline(cell.tokens)}</td>`).join("")}</tr>`)
        .join("");
      return `<div class="table"><table><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table></div>`;
    },
  },
});

DOMPurify.addHook("afterSanitizeAttributes", (node) => {
  if (node.tagName === "A") {
    node.setAttribute("target", "_blank");
    node.setAttribute("rel", "noopener noreferrer");
  }
});

export function renderMarkdown(source: string): string {
  const html = marked.parse(source, { async: false });
  return DOMPurify.sanitize(html, {
    ADD_ATTR: ["target", "data-copy"],
    FORBID_TAGS: ["style", "form", "input", "iframe", "img"],
  });
}

const URL_PATTERN = /(https?:\/\/[^\s<>"')\]]+)/g;

export function renderPlain(source: string): string {
  const html = escape(source).replace(URL_PATTERN, (url) => `<a href="${url}">${url}</a>`);
  return DOMPurify.sanitize(html.replace(/\n/g, "<br>"), { ADD_ATTR: ["target"] });
}

/** One line of Markdown, such as a table cell: links and emphasis without paragraphs. */
export function renderInline(source: string): string {
  const html = marked.parseInline(source, { async: false });
  return DOMPurify.sanitize(html, { ADD_ATTR: ["target"], ALLOWED_TAGS: ["a", "strong", "em", "code", "del", "br"] });
}
