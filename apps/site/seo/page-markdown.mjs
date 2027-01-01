// a page's own words as markdown, for assistants that read the site (served at <page>.md, see server.js). it is the same
// text the html page shows: what is only decoration, navigation or the live demo is left out, a real screenshot keeps its alt text and caption, and a figure its words
const LABEL = new Set(['span', 'b', 'strong', 'small', 'time', 'i', 'em']);
const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const SKIP = new Set(['script', 'style', 'svg', 'figure', 'nav', 'button', 'template', 'form', 'dialog', 'video', 'iframe', 'select', 'noscript']);
const SKIP_CLASS = /(?:^|\s)(?:hero-stage|crumb|toc|docs-jump|docs-side|doc-toc|seo-cta|side|st-read)(?:\s|$)/;
const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', hellip: '...', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', middot: '·', rarr: '→', times: '×' };
const decode = (s) => s.replace(/&(#x?[0-9a-f]+|\w+);/gi, (all, e) => (e[0] === '#' ? String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : Number(e.slice(1))) : ENTITIES[e] ?? all));

function parse(html) {
  const root = { tag: 'root', attrs: '', kids: [] }, stack = [root];
  for (const m of html.matchAll(/<!--[\s\S]*?-->|<(script|style)\b[\s\S]*?<\/\1>|<\/([a-z][\w-]*)\s*>|<([a-z][\w-]*)((?:"[^"]*"|'[^']*'|[^'">])*?)(\/?)>|([^<]+)/gi)) {
    const [, , close, open, attrs, self, text] = m, top = stack.at(-1);
    if (text !== undefined) top.kids.push(text);
    else if (close) { const at = stack.findLastIndex((n) => n.tag === close.toLowerCase()); if (at > 0) stack.length = at; }
    else if (open) { const node = { tag: open.toLowerCase(), attrs: attrs || '', kids: [] }; top.kids.push(node); if (!self && !VOID.has(node.tag)) stack.push(node); }
  }
  return root;
}
const attr = (n, name) => { const m = new RegExp(`(?:^|\\s)${name}="([^"]*)"`).exec(n.attrs); return m ? decode(m[1]) : null; };
const hidden = (n) => SKIP.has(n.tag) || attr(n, 'aria-hidden') === 'true' || /(?:^|\s)hidden(?:\s|=|$)/.test(n.attrs) || SKIP_CLASS.test(attr(n, 'class') || '');
const squash = (s) => s.replace(/\s+/g, ' ');

export function pageMarkdown(html, { url, title, description, base }) {
  const abs = (href) => (href.startsWith('/') ? base + href : href.startsWith('#') ? url + href : href);
  const inline = (n) => {
    if (typeof n === 'string') return squash(decode(n));
    if (hidden(n)) return '';
    const inner = () => joined(n.kids);
    if (n.tag === 'br') return '\n';
    if (n.tag === 'code') return `\`${inner().trim()}\``;
    if (n.tag === 'sup') return inner().trim() ? ` [${inner().trim()}]` : '';
    if (n.tag === 'strong' || n.tag === 'b') { const s = inner().replaceAll('**', ''); return s.trim() ? s.replace(s.trim(), () => `**${s.trim()}**`) : s; }
    if (n.tag === 'a') { const s = squash(inner()).trim(), href = attr(n, 'href'); return !s ? '' : !href || /^\d+$/.test(s) ? s : `[${s}](${abs(href)})`; }
    // sibling blocks inside one line of text still need a space between them
    return BLOCK.has(n.tag) ? ` ${inner()} ` : inner();
  };
  const BLOCK = new Set(['p', 'div', 'section', 'article', 'header', 'footer', 'main', 'aside', 'ul', 'ol', 'li', 'dl', 'dt', 'dd', 'table', 'pre', 'blockquote', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'details', 'summary']);
  // labels the page sets apart with layout alone ("researcher" "reads the tabs") get a space between them
  const joined = (kids) => kids.reduce((all, k) => {
    const next = inline(k), apart = LABEL.has(k.tag) || all.apart;
    const gap = apart && /[\p{L}\p{N}*.)\]]$/u.test(all.text) && /^[\p{L}\p{N}$*[(]/u.test(next);
    return next ? { text: all.text + (gap ? ' ' : '') + next, apart: LABEL.has(k.tag) } : all;
  }, { text: '', apart: false }).text;
  const line = (n) => joined(n.kids).split('\n').map((s) => squash(s).replace(/ ([.,;:])(?=\s|$)/g, '$1').trim()).filter(Boolean).join('\n');
  const find = (n, tag, out = []) => { for (const k of n.kids) if (typeof k !== 'string') { if (k.tag === tag) out.push(k); else find(k, tag, out); } return out; };
  const out = [];
  const put = (s) => { if (s && s.trim()) out.push(s); };
  const list = (n, depth) => n.kids.filter((k) => k.tag === 'li' && !hidden(k)).map((li, i) => {
    const nested = li.kids.filter((k) => k.tag === 'ul' || k.tag === 'ol'), own = { ...li, kids: li.kids.filter((k) => !nested.includes(k)) };
    return [`${'  '.repeat(depth)}${n.tag === 'ol' ? `${i + 1}.` : '-'} ${line(own).replace(/\n/g, ' ')}`, ...nested.map((k) => list(k, depth + 1))].join('\n');
  }).filter((s) => !/^\s*(?:-|\d+\.)\s*$/.test(s)).join('\n');
  const walk = (n) => {
    let run = [];
    const flush = () => { put(line({ kids: run })); run = []; };
    for (const k of n.kids) {
      if (typeof k === 'string') { run.push(k); continue; }
      // a real screenshot says something, so it stays, with its caption; the drawn pictures do not
      if (k.tag === 'figure' && /(?:^|\s)seo-shot(?:\s|$)/.test(attr(k, 'class') || '')) {
        flush();
        const [img] = find(k, 'img'), [caption] = find(k, 'figcaption');
        put(`![${attr(img, 'alt')}](${abs(attr(img, 'src'))})`);
        if (caption) put(line(caption));
        continue;
      }
      // a figure's words are real text, so they stay; its little drawings do not
      if (k.tag === 'figure' && /(?:^|\s)seo-fig(?:\s|$)/.test(attr(k, 'class') || '')) { flush(); walk(k); continue; }
      if (hidden(k)) continue;
      const h = /^h([1-6])$/.exec(k.tag);
      if (!BLOCK.has(k.tag)) { run.push(k); continue; }
      flush();
      if (h) put(`${'#'.repeat(Number(h[1]))} ${line(k).replace(/\n/g, ' ')}`);
      else if (k.tag === 'ul' || k.tag === 'ol') put(list(k, 0));
      else if (k.tag === 'pre') put('```\n' + decode(find(k, 'code').concat(k)[0].kids.map(function raw(x) { return typeof x === 'string' ? x : x.kids.map(raw).join(''); }).join('')).trim() + '\n```');
      else if (k.tag === 'table') {
        const rows = find(k, 'tr').map((tr) => tr.kids.filter((c) => c.tag === 'th' || c.tag === 'td').map((c) => line(c).replace(/\n/g, ' ').replace(/\|/g, '\\|')));
        if (rows.length) put([rows[0], rows[0].map(() => '---'), ...rows.slice(1)].map((r) => `| ${r.join(' | ')} |`).join('\n'));
      } else if (k.tag === 'dt') put(`**${line(k)}**`);
      else if (k.tag === 'summary') put(`**${line(k)}**`);
      else if (k.tag === 'p') put(line(k));
      else walk(k);
    }
    flush();
  };
  const body = /<main\b[^>]*>([\s\S]*)<\/main>/.exec(html)?.[1] ?? '';
  walk(parse(body));
  const words = out.join('\n\n').replace(/\n{3,}/g, '\n\n').trim();
  return `---\ntitle: ${JSON.stringify(title)}\ndescription: ${JSON.stringify(description)}\nurl: ${url}\n---\n\n${words}\n`;
}
