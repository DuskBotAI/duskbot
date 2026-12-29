// puts a family's page into the site's own shell (written by shell.mjs at build time) with its title, canonical, robots and
// share tags. pure
export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const ROBOTS = { released: 'max-image-preview:large', stock: 'noindex, follow' };
const ld = (data) => `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;
const absolute = (siteUrl, at) => (/^https?:\/\//.test(at) ? at : siteUrl + at);

export function createPage({ shell, siteUrl }) {
  // the shell is cut once at its {{marks}}; a value is put in as it is, so nothing in it can be read as a mark
  const cut = shell.html.split(/\{\{(\w+)\}\}/);
  return function page({ path, title, description, canonical = path, body, head = '', jsonLd = [], styles = [], scripts = [], kind = '', card = 'home', state = 'stock' }) {
    const picture = typeof card === 'string' ? shell.cards[card] || shell.cards.home : card, all = jsonLd ? [jsonLd].flat() : [];
    const value = {
      title: esc(title), description: esc(description), robots: ROBOTS[state] || ROBOTS.stock, canonical: esc(absolute(siteUrl, canonical)), markdown: esc(`${path}.md`), url: esc(siteUrl + path),
      image: esc(absolute(siteUrl, picture.wide)), alt: esc(picture.alt || ''), kind: esc(kind), body,
      head: `${styles.map((href) => `<link rel="stylesheet" href="${esc(href)}">`).join('\n')}${all.map((d) => `\n${ld(d)}`).join('')}${head}`,
      scripts: scripts.map((src) => `<script src="${esc(src)}" defer></script>`).join('\n'),
    };
    let out = '';
    for (let i = 0; i < cut.length; i++) out += i % 2 ? value[cut[i]] ?? '' : cut[i];
    return out;
  };
}
