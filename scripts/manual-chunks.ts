/** Rollup `manualChunks` for the web and phone builds. */

/** What react-markdown, remark-gfm, remark-math and mdast-util-from-markdown load, with every package they import, so
 * the chunk imports nothing from the app's own chunks. KaTeX is not here: it loads on the first formula. */
const MARKDOWN_PACKAGES = new Set([
  "@ungap/structured-clone", "bail", "ccount", "character-entities", "character-entities-html4", "character-entities-legacy",
  "character-reference-invalid", "comma-separated-tokens", "decode-named-character-reference", "dequal", "devlop",
  "estree-util-is-identifier-name", "extend", "hast-util-to-jsx-runtime", "hast-util-whitespace", "html-url-attributes",
  "inline-style-parser", "is-alphabetical", "is-alphanumerical", "is-decimal", "is-hexadecimal", "is-plain-obj",
  "longest-streak", "markdown-table", "parse-entities", "property-information", "react-markdown", "space-separated-tokens",
  "stringify-entities", "style-to-js", "style-to-object", "trim-lines", "trough", "unified", "zwitch",
]);
const MARKDOWN_PREFIXES = ["remark-", "mdast-", "micromark", "unist-", "vfile"];

function packageOf(id: string): string | undefined {
  const marker = "node_modules/";
  const at = id.lastIndexOf(marker);
  if (at < 0) return undefined;
  const [first, second] = id.slice(at + marker.length).split("/");
  return first?.startsWith("@") ? `${first}/${second}` : first;
}

/** Rollup moves a manual chunk's dependencies into it, so what markdown shares with the rest of the app needs a chunk of
 * its own, or every chunk that uses React would load the markdown stack and a formula's KaTeX would load at launch. */
const OWN_CHUNKS: Readonly<Record<string, string>> = {
  react: "vendor-react", "react-dom": "vendor-react", scheduler: "vendor-react", katex: "vendor-katex",
};

/** KaTeX runs code when it loads, so an import of it that nothing uses (micromark-extension-math's HTML output) would
 * keep it in the launch path. Dropping that import leaves KaTeX to the dynamic import that renders a formula. */
export const treeshake = { moduleSideEffects: (id: string) => packageOf(id) !== "katex" };

export function manualChunks(id: string): string | undefined {
  if (id.endsWith("/src/locales/en.json")) return "locale-en";
  const name = packageOf(id);
  if (name && Object.hasOwn(OWN_CHUNKS, name)) return OWN_CHUNKS[name];
  if (name && (MARKDOWN_PACKAGES.has(name) || MARKDOWN_PREFIXES.some((prefix) => name.startsWith(prefix)))) return "vendor-markdown";
  return undefined;
}
