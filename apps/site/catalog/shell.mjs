// the build's half: the site's own layout with {{marks}} where a family's page goes, kept in _shell.json beside the pages, so
// the server never needs the build's code to make a page
import fs from 'node:fs';
import path from 'node:path';

const MARK = { title: 'xtitlex', description: 'xdescriptionx', at: '/xaddressx', image: '/xcardx.jpg', alt: 'xaltx', kind: 'xkindx', body: '<i>xbodyx</i>', style: 'xstylex', script: 'xscriptx' };

export function shellFrom(html, siteUrl) {
  const swap = (text, from, to) => { if (!text.includes(from)) throw new Error(`the page shell has no ${from}`); return text.replaceAll(from, to); };
  let out = swap(html, `<link rel="canonical" href="${siteUrl}${MARK.at}">`, '<link rel="canonical" href="{{canonical}}">');
  out = swap(out, `href="${MARK.at}.md"`, 'href="{{markdown}}"');
  out = swap(out, `${siteUrl}${MARK.at}`, '{{url}}');
  out = swap(out, `${siteUrl}${MARK.image}`, '{{image}}');
  out = swap(out, 'content="max-image-preview:large"', 'content="{{robots}}"');
  for (const k of ['title', 'description', 'alt', 'kind', 'body']) out = swap(out, MARK[k], `{{${k}}}`);
  out = swap(out, '\n</head>', '\n{{head}}\n</head>');
  return swap(out, '\n<!--/email_off-->', '\n{{scripts}}\n<!--/email_off-->');
}

export function buildShell({ site, layout, SITE_URL, cards }) {
  const html = shellFrom(layout({ title: MARK.title, description: MARK.description, page: MARK.at.slice(1), at: MARK.at, section: 'catalog', ogImage: MARK.image, ogAlt: MARK.alt, kind: MARK.kind, body: MARK.body }), SITE_URL);
  const file = path.join(site, '_shell.json'), text = JSON.stringify({ v: 1, html, cards }) + '\n';
  if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== text) fs.writeFileSync(file, text);
}
