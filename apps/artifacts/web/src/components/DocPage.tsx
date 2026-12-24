import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";

/** A read-only page of one version's Markdown: an older version, outside the live document. */
export function DocPage({ markdown }: { markdown: string | null }) {
  return (
    <article className="doc-page mx-auto w-full max-w-[720px] px-6 pb-24 pt-12 sm:px-10">
      {markdown === null
        ? <div aria-hidden="true" className="space-y-3">{[62, 100, 92, 84, 40].map((w, i) => <div key={i} className="rounded-full bg-ink/[0.06]" style={{ width: `${w}%`, height: i === 0 ? 24 : 14, marginBottom: i === 0 ? 24 : 0 }} />)}</div>
        : <Markdown remarkPlugins={[remarkGfm]}>{markdown}</Markdown>}
    </article>
  );
}
