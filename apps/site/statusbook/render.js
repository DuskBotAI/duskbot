// the pages themselves. pure: data in, html, json, rss or a calendar out. every word from a feed goes through esc()
import { MIN, DAY, DAYS } from './facts.js';
import { dayStart, monthOf, monthStart, monthEnd, noticesOf, partsOf, knownFrom, record, sums, byPart, whens, quietRun, lengthOf, dayFacts, daysOf, depth, asCounted } from './facts.js';
import * as W from './words.js';
import * as D from './draw.js';

const { esc, num, count, plural, span, date, stamp, small, quote, its, partName, monthName, dayName, iso, hm, SHORT } = W;
export const SITE = 'https://dusk.bot', FRONT = '/status/all';
export const CATS = { ai: 'ai', developer: 'developer tools', cloud: 'cloud and hosting', work: 'work apps', sales: 'sales and marketing', money: 'money', shops: 'shops and orders', games: 'games', media: 'music, video and reading', social: 'social and chat', phone: 'phone and internet', school: 'school', health: 'health', security: 'security and sign-in', home: 'home and devices', travel: 'travel and maps', public: 'public services', other: 'everything else' };
const CHIP = { developer: 'developers', cloud: 'cloud', sales: 'sales', shops: 'shops', media: 'media', social: 'social', phone: 'phone', security: 'security', home: 'home', travel: 'travel', public: 'public', other: 'other', work: 'work' };
const DEPTHS = ['no notice', 'up to 30 minutes', 'up to 2 hours', 'up to 8 hours', 'most of the day', 'all day'];
const crumb = (...items) => `<p class="crumb"><a href="/">dusk bot</a>${items.map(([name, href]) => `<span aria-hidden="true">/</span>${href ? `<a href="${href}">${esc(name)}</a>` : esc(name)}`).join('')}</p>`;
const ld = (siteUrl, items) => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: items.map(([name, at], i) => ({ '@type': 'ListItem', position: i + 1, name, item: siteUrl + at })) });
const webPage = (siteUrl, at, title, description, t) => ({ '@context': 'https://schema.org', '@type': 'WebPage', url: siteUrl + at, name: title, description, ...(t ? { dateModified: iso(t) } : {}), isPartOf: { '@type': 'WebSite', name: 'dusk bot', url: `${siteUrl}/` }, publisher: { '@type': 'Organization', '@id': `${siteUrl}/#organization`, name: 'dusk bot', url: `${siteUrl}/` } });
const button = (href, label) => `<a class="sb-btn" href="${href}">${label}</a>`;
const words = (html) => html.replace(/<[^>]*>/g, '').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

// two are worth a page of their own when both have a list that covers most of the 90 days and there is something in them
export const worthComparing = (a, b) => a.known >= 60 && b.known >= 60 && a.count > 0 && b.count > 0 && a.count + b.count >= 5;
// the line of days for the script: how many notices and minutes each one had
const dayData = (days) => days.map((d) => (d.m === null ? '-' : `${d.n}.${d.m}`)).join(' ');
const reading = (days, { first, last, say }) => `<div class="wrap sb-read" data-slot="read" data-list="${dayData(days)}" data-first="${iso(days[0].day)}"><span>${first}</span><p data-say>${say}</p><span>${last}</span></div>`;

export function createPages({ siteUrl, bot, api }) {
  // links to our own page about a notice when it has one, and to the company's page when it does not
  const noticeLink = (s, p, i, max) => { const own = p.incidents.get(i.id), t = max ? quote(i.title, max) : small(i.title); return own ? `<a href="/status/${own.owner || s.id}/${own.slug}">${esc(t)}</a>` : `<a href="${esc(i.url)}" rel="nofollow noopener">${esc(t)}</a>`; };
  const quoted = (s, p) => (i) => noticeLink(s, p, i, 80);
  const state = (v) => (v.stale ? 'unknown' : v.state);
  const checkLine = (v, now, asked) => (v.checkedAt ? `${v.stale ? 'last answer' : 'checked'} at ${stamp(v.checkedAt)}<span data-age="${v.checkedAt}">${W.age(v.checkedAt, now)}</span>. ${asked ? 'asking again now. ' : ''}` : '');

  // ---- pieces ----
  function noticeRows(s, p, rows, { names, year = false, parts = true } = {}) {
    return `<ul class="sb-notices">${rows.map((i) => { const at = parts && !(s.only?.length === 1) ? [...new Set((i.p || []).map((x) => names.get(x)).filter(Boolean).map(small))] : [], l = lengthOf(i); return `<li><time datetime="${iso(i.at)}" data-t="day">${dayName(i.at, year)}</time><div>${noticeLink(s, p, i)}${at.length ? `<span>${esc(W.some(at, 3))}</span>` : ''}</div><em>${i.end === null ? 'still open' : l === null ? '<span>length not given</span>' : span(l)}${i.impact && i.impact !== 'info' ? `<span>${i.impact}</span>` : ''}</em></li>`; }).join('')}</ul>`;
  }
  function openNotices(s, p, v) {
    return v.open.slice(0, 3).map((i) => { const u = i.up[0]; return `<article class="sb-open is-${v.state === 'down' ? 'down' : 'on'}"><h2>${noticeLink(s, p, i)}</h2><p class="sb-meta">${v.stale ? 'open when we last looked' : 'open now'}, started ${stamp(i.at)}${i.stage ? `. stage: ${esc(i.stage)}` : ''}</p>${u ? `<blockquote><p>${esc(W.cutTitle(u[2], 420))}</p><footer>${esc(s.vendor)}, ${stamp(u[0])}</footer></blockquote>` : ''}</article>`; }).join('') + (v.forgotten.length ? `<p class="sb-fine">${v.forgotten.length === 1 ? 'one older notice is' : `${count(v.forgotten.length)} older notices are`} still marked open on ${s.from} with no word for over a week: ${v.forgotten.slice(0, 2).map((i) => noticeLink(s, p, i)).join(', ')}. we do not count ${v.forgotten.length === 1 ? 'it' : 'them'} in the answer above.</p>` : '');
  }
  function partRows(s, p, v) {
    const all = v.parts, order = { down: 0, degraded: 1, maintenance: 2, up: 3 }, rows = [...all].map((x) => ({ x, name: partName(x, all), page: p.partById.get(x.id), n: p.partCount.get(x.id) || 0 })).sort((a, b) => order[a.x.state] - order[b.x.state] || b.n - a.n);
    const row = ({ x, name, page, n }) => { const st = v.stale ? 'unknown' : x.state; return `<li class="s-${st}">${D.mark(st)}<div>${page ? `<a href="/status/${s.id}/${page.slug}">${esc(name)}</a>` : s.elsewhere?.has(x.name) ? `<a href="${s.elsewhere.get(x.name)}">${esc(name)}</a>` : `<b>${esc(name)}</b>`}${n ? `<span>${plural(n, 'notice')} on record</span>` : ''}</div><em>${SHORT[st]}</em></li>`; };
    const first = rows.slice(0, rows.length > 12 ? 10 : 12), rest = rows.slice(first.length);
    return `<ul class="sb-parts">${first.map(row).join('')}</ul>${rest.length ? `<details class="sb-more"><summary>the other ${num(rest.length)} parts</summary><ul class="sb-parts">${rest.slice(0, 200).map(row).join('')}</ul></details>` : ''}`;
  }
  const helper = (s) => `<section class="sb-me" aria-labelledby="me" data-me data-name="${esc(s.low)}" data-many="${s.many ? 1 : ''}" data-from="${esc(s.from)}" data-site="https://${esc(s.site)}"><h2 id="me">is it just me?</h2><p>three checks from your own browser. nothing is saved.</p><ol><li><b>your connection</b><em data-out>not checked</em></li><li><b>the way to ${esc(s.site.replace(/^www\./, ''))}</b><em data-out>not checked</em></li><li><b>what ${esc(s.vendor)} says</b><em data-out>not checked</em></li></ol><p class="sb-verdict" data-verdict aria-live="polite"></p><button type="button" class="sb-btn is-dark" data-run>check it now</button></section>`;
  const picker = (s) => { const near = api.near(s, 6); return `<section class="wrap sb-near" aria-labelledby="near"><h2 id="near">${esc(CATS[s.cat] || 'others')} right now</h2><ul class="sb-tiles">${near.map((o) => tile(o)).join('')}</ul><p>${button(`${FRONT}#${s.cat}`, `all ${num(api.countOf(s.cat))} in ${esc(CATS[s.cat])}`)} ${api.pairsOf(s).slice(0, 3).map((q) => button(q.href, `${esc(q.a.low)} or ${esc(q.b.low)}`)).join(' ') || (near[0] ? button(`/status/compare?a=${s.id}&amp;b=${near[0].s.id}`, `${esc(s.low)} beside ${esc(near[0].s.low)}`) : '')}</p></section>`; };
  const tile = ({ s, v }) => `<li><a href="${api.href(s)}">${D.mark(state(v))}<span>${esc(s.low)}</span><em>${SHORT[state(v)]}</em></a></li>`;
  // the check asks the company's own address from the visitor's browser, and that often sends on to its www twin
  const reach = (s) => { const h = s.site.replace(/^www\./, ''); return [`https://${h}`, `https://www.${h}`]; };
  function source(s, d, m, { more = '' } = {}) {
    const from = knownFrom(d), proof = api.proof(s);
    return `<section class="wrap sb-from" aria-labelledby="from"><h2 id="from">where this comes from</h2><p>we read ${s.from} (<a href="${esc(s.url)}" rel="noopener">${esc(s.url.replace(/^https:\/\/(?:www\.)?|\/$/g, ''))}</a>) ${W.often(api.every(s))}${api.every(s) > 5 * MIN ? ', more often while it has trouble, and again when somebody opens this page' : ''}. we do not test ${esc(s.low)} ourselves and take no reports from visitors, so ${s.vendor === s.low && !s.many ? 'the company' : esc(s.vendor)} can know about trouble before this page does. dusk bot has no tie to ${esc(s.vendor)}.</p><p>${m.since ? `our own checks began on ${date(m.since)}. ` : ''}${d.inc.length ? (d.full ? `the notices before that are everything on the company's own list${d.made ? `, which began on ${date(d.made)}` : ''}.` : from ? `the notices before that come from the company's own list, back to ${date(from)}.` : '') : 'the company lists no older notices.'}${proof ? ` since then its page said ${esc(s.low)} was up in ${proof.share}% of ${num(proof.n)} checks.` : ''}</p>${more}</section>`;
  }
  const useIt = (s) => `<section class="wrap sb-use" aria-labelledby="use"><h2 id="use">get told when it changes</h2><div class="sb-cards"><div><h3>follow it</h3><p>rss for every notice as it opens and closes, and a calendar of planned work.</p><p>${button(`/status/${s.id}.xml`, 'rss')} ${button(`/status/${s.id}.ics`, 'calendar')} ${button(`/status/${s.id}.json`, 'json')}</p></div><div><h3>show it</h3><p>a badge for a readme or a help page. always current, no key.</p><p class="sb-badge"><img src="/status/${s.id}.svg" alt="${esc(s.low)} status badge" height="24"></p><div class="code"><pre><code>[![${esc(s.low)} status](${SITE}/status/${s.id}.svg)](${SITE}${api.href(s)})</code></pre><button class="copy" type="button" data-copy>copy</button></div></div><div class="is-bot"><h3>have a bot watch it</h3><p>in dusk bot, give a bot this routine and it writes to you when the answer changes.</p><div class="code"><pre><code>every 10 minutes read ${SITE}/status/${s.id}.json. tell me when "state" is not what it was last time.</code></pre><button class="copy" type="button" data-copy>copy</button></div></div></div></section>`;

  // ---- one service ----
  function service(s, { d, v, p, m, now, asked }) {
    const mine = noticesOf(s, d), from = knownFrom(d), r = record(mine, from, now), names = p.names, tops = byPart(r.list, names), run = quietRun(r.days), name = s.low, [yes, rest] = W.answer(name, v), be = s.many ? 'are' : 'is', at = api.href(s);
    const months = lastMonths(s, mine, from, now), w = mine.length >= 30 ? whens(mine) : null, link = quoted(s, p), text = W.recordText(s, r, { parts: tops, run, months, link, now });
    const last = mine.find((i) => i.end !== null), planned = (d.planned || []).filter((i) => (!s.only || i.p?.some((x) => partsOf(s, d)?.some((q) => q.id === x))) && (i.until || i.at) > now - 6 * 3.6e6).sort((a, b) => a.at - b.at).slice(0, 5);
    const label = r.known ? `the last ${r.known} days, one block a day. ${r.touched ? `${plural(r.touched, 'day')} had a notice` : 'no day had a notice'}` : 'no record of past days yet';
    const ask = `${s.many ? 'Are' : 'Is'} ${s.name} down?`, title = [' Live status and outage history', ' Live status and history', ' Live status', ''].map((x) => ask + x).find((x) => x.length <= 65) || ask, desc = descOf(s, r, now);
    const body = `<div class="sb" data-status="${s.id}" data-state="${state(v)}" data-rev="${api.rev(v)}" data-at="${v.checkedAt || 0}"${asked ? ' data-asked' : ''}>
<header class="sb-top wrap">${crumb(['status', FRONT], [name])}
<h1>${be} ${esc(name)} down?</h1>
<p class="sb-answer" data-slot="answer" aria-live="polite"><b>${esc(yes)}</b> ${esc(many(s, rest))}</p>
<p class="sb-now" data-slot="now">${W.sentence(s, v)}</p>
<p class="sb-check"><span data-slot="check">${checkLine(v, now, asked)}</span><a href="${esc(s.url)}" rel="noopener">see ${s.from}</a></p>
</header>
<div data-slot="scene">${D.ninety(bot, s, state(v), r.days, label)}</div>
${reading(r.days, { first: `<i class="far">${dayName(r.days[0].day, false)}</i><i class="near">${dayName(r.days[45].day, false)}</i>`, say: r.known ? `one block is one day. a hole is a day with a notice, deeper when it lasted longer.${r.known < DAYS ? ' dotted days are before the list starts.' : ''}` : 'dotted days are days we have no list for.', last: 'today' })}
<div class="wrap sb-main"><div class="sb-opens" data-slot="open">${openNotices(s, p, v)}</div>
${v.lists ? `<section aria-labelledby="parts"><h2 id="parts">part by part</h2><div data-slot="parts">${partRows(s, p, v)}</div></section>` : `<section aria-labelledby="parts"><h2 id="parts">what this page can tell</h2><p class="sb-text">${s.from} does not say how each part is doing. it posts a notice when something breaks, so no notice is the best sign it can give.</p>${mine.length ? noticeRows(s, p, mine.slice(0, 5), { names }) : ''}</section>`}
${helper(s)}</div>
<section class="wrap sb-record" aria-labelledby="record"><h2 id="record">${esc(W.recordHead(name, r))}</h2><div class="sb-say">${text.map((x) => `<p>${x}</p>`).join('')}</div>
${tops.length > 1 ? partTable(s, p, tops, partsFrom(d, mine), now) : ''}</section>
${months.filter((x) => x.known).length > 2 && mine.length > 2 ? `<section class="wrap sb-months" aria-labelledby="months"><h2 id="months">month by month</h2>${D.bars(months.map((x) => ({ name: monthName(x.month, false).slice(0, 3), full: x.month.slice(0, 4), n: x.count, href: p.months.has(x.month) ? `/status/${s.id}/${x.month}` : null, on: x.month === monthOf(now) })))}<p class="sb-fine">notices that began in each month${p.months.size ? '. open a month for its days' : ''}. ${monthName(months.at(-1).month, false)} is not over yet.</p></section>` : ''}
${w ? `<section class="wrap sb-when" aria-labelledby="when"><h2 id="when">when it tends to break</h2><p class="sb-text">${W.whenText(name, w, mine.length)}</p><div class="sb-two">${D.bars(W.WEEK.map((x, i) => ({ name: x.slice(0, 3), n: w.week[i] })), { high: 9 })}${D.bars(Array.from({ length: 8 }, (_, i) => ({ name: `${String(i * 3).padStart(2, '0')}h`, n: w.hours[i * 3] + w.hours[i * 3 + 1] + w.hours[i * 3 + 2] })), { high: 9 })}</div><p class="sb-fine">start times of the ${num(mine.length)} notices since ${date(mine.at(-1).at)}, by day and by three hours, in utc.</p></section>` : ''}
${planned.length ? `<section class="wrap sb-planned" aria-labelledby="planned"><h2 id="planned">planned work</h2><ul class="sb-notices">${planned.map((i) => `<li><time datetime="${iso(i.at)}" data-t="day">${dayName(i.at, false)}</time><div><a href="${esc(i.url)}" rel="nofollow noopener">${esc(small(i.title))}</a><span>${i.at < now ? 'going on now, ' : 'from '}${i.at < now ? 'since ' : ''}${stamp(i.at)}</span></div><em>${i.until && i.until > i.at ? span((i.until - i.at) / MIN) : ''}</em></li>`).join('')}</ul></section>` : ''}
${mine.length && v.lists ? `<section class="wrap" aria-labelledby="latest"><h2 id="latest">latest notices</h2><div data-slot="history">${noticeRows(s, p, mine.slice(0, 10), { names, year: mine[Math.min(9, mine.length - 1)].at < now - 300 * DAY })}</div></section>` : ''}
${picker(s)}
${useIt(s)}
${source(s, d, m)}
</div>`;
    const faq = [last ? [`When was the last ${s.name} outage or notice?`, words(`${s.vendor} last closed a notice on ${dayName(last.end)}: ${quote(last.title)}.${lengthOf(last) ? ` it was open for ${span(lengthOf(last))}.` : ''}`)] : null, r.known >= 60 && r.count ? [`How often does ${s.name} go down?`, `${s.vendor} posted ${plural(r.count, 'notice')}${s.only ? ` about ${name}` : ''} in the last ${r.known} days, on ${plural(r.touched, 'different day')}.${r.typical !== null ? ` half of those with a known length were over within ${span(r.typical)}.` : ''} not every notice is a full outage.`] : null].filter(Boolean);
    return { title: W.cutTitle(title, 70), description: desc, body, canonical: at, updatedAt: movedAt(mine, d), jsonLd: [ld(siteUrl, [['dusk bot', '/'], ['Status', FRONT], [s.name, at]]), webPage(siteUrl, at, title, desc, movedAt(mine, d)), ...(faq.length ? [] : [])], connect: reach(s), cacheSeconds: 60 };
  }
  // the oldest notices come from a page that does not name parts, so what is said about parts starts later
  const partsFrom = (d, l) => { const from = knownFrom(d); return l.some((i) => !i.p) ? Math.max(from || 0, l.findLast((i) => i.p?.length)?.at || 0) : from; };
  const many = (s, t) => (s.many ? t.replace(/ is (?=down|up|having|being)/, ' are ') : t);
  const movedAt = (l, d) => Math.max(0, ...l.slice(0, 40).flatMap((i) => [i.at, i.end || 0, i.up[0]?.[0] || 0]).filter((t) => t <= Date.now())) || d.made || null;
  // names as their owners write them, for a line that is read outside this site
  const named = (t, ...who) => who.reduce((x, s) => x.replace(new RegExp(`(?<![\\w.])${s.low.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\w])`, 'gi'), () => s.name), t);
  // the whole name, however long, since two parts may differ in one word; more when there is room
  const partTitle = (n) => { const base = `${/ apps$/i.test(n) ? 'Are' : 'Is'} ${n} down?`; for (const more of [' Status and past outages', ' Past outages', '']) if ((base + more).length <= 65) return base + more; return `Is ${W.cutTitle(n, 130)} down?`; };
  function descOf(s, r) {
    const a = `Live answer from ${its(s.officialName || s.name)} own status page.`, b = !r.known ? '' : r.count ? `${plural(r.count, 'notice')} in the last ${r.known} days${r.sized > 2 ? `, half of them over within ${span(r.typical)}` : r.sized === 1 && r.count === 1 ? `, over after ${span(r.typical)}` : ''}.` : `No notice in the last ${r.known} days.`;
    return W.describe([a, b, 'Parts, past outages and a check from your side.'], 160);
  }
  function lastMonths(s, mine, from, now) {
    const out = []; let m = monthOf(now);
    for (let k = 0; k < 12; k++) { const a = monthStart(m), b = monthEnd(m), known = from !== null && from !== undefined && b > from; out.unshift({ month: m, known, whole: known && a >= dayStart(from), count: mine.filter((i) => i.at >= a && i.at < b).length }); m = monthOf(a - DAY); }
    while (out.length > 1 && !out[0].known) out.shift();
    return out;
  }
  function partTable(s, p, tops, from, now) {
    const start = Math.max(from || 0, dayStart(now) - (DAYS - 1) * DAY);
    return `<div class="sb-table"><table><thead><tr><th scope="col">part</th><th scope="col">last 90 days</th><th scope="col">notices</th><th scope="col">typical length</th><th scope="col">longest</th></tr></thead><tbody>${tops.slice(0, 10).map((t) => { const x = sums(t.list.filter((i) => (i.end ?? now) >= start), now), pg = p.partById.get(t.id); return `<tr><th scope="row">${pg ? `<a href="/status/${s.id}/${pg.slug}">${esc(small(t.name))}</a>` : esc(small(t.name))}</th><td class="is-strip">${D.strip(daysOf(t.list, from, now))}</td><td data-label="notices">${x.count}</td><td data-label="typical">${x.typical === null ? '-' : span(x.typical)}</td><td data-label="longest">${x.longest ? span(lengthOf(x.longest)) : '-'}</td></tr>`; }).join('')}</tbody></table></div><p class="sb-fine">a notice that touches several parts is counted for each of them. a notice is not always a full outage: it can be one country or one button.</p>`;
  }

  // ---- one part of a service ----
  function part(s, slug, { d, v, p, m, now, asked }) {
    const x = p.parts.get(slug); if (!x) return null;
    const own = partsOf(s, d), q = own.find((y) => y.id === x.id), low = partName(q, own), title_ = W.fullName(s, q, own);
    const listed = noticesOf(s, d).filter((i) => i.p?.length), mine = listed.filter((i) => i.p.includes(x.id)), start = listed.at(-1).at, r = record(mine, partsFrom(d, noticesOf(s, d)), now), st = v.stale ? 'unknown' : q.state, open = v.open.filter((i) => i.p?.includes(x.id));
    const others = byPart(mine, p.names).filter((o) => o.id !== x.id).map((o) => ({ ...o, n: o.list.length })), whole = sums(listed, now), here = sums(mine, now), link = quoted(s, p);
    const ans = { up: ['no.', 'it is up.'], degraded: ['partly.', 'it is having trouble.'], down: ['yes.', 'it is down.'], maintenance: ['partly.', 'it is being worked on.'], unknown: ["we can't tell", 'right now.'] }[st];
    const at = `/status/${s.id}/${slug}`, title = partTitle(title_), desc = W.describe([`How it is now, read from ${its(s.vendorName || s.name)} status page, and the ${mine.length} notices that named ${W.cutTitle(title_, 60)} since ${W.titleDay(mine.at(-1).at)}.`, r.sized > 2 ? `Half of the latest ones were over within ${span(r.typical)}.` : '']);
    const text = W.partText(s, { low }, r, mine, { link, others, place: x.place, total: listed.length });
    if (here.typical !== null && whole.typical !== null && here.sized > 4) { const a = here.typical, b = whole.typical; text.push(a > b * 1.3 ? `its notices last longer than most here: half are over within ${span(a)}, against ${span(b)} for all of ${esc(s.low)}.` : a < b * 0.75 ? `its notices are shorter than most here: half are over within ${span(a)}, against ${span(b)} for all of ${esc(s.low)}.` : ''); }
    const body = `<div class="sb" data-status="${s.id}" data-state="${st}" data-rev="${api.rev(v)}" data-at="${v.checkedAt || 0}"${asked ? ' data-asked' : ''}>
<header class="sb-top wrap">${crumb(['status', FRONT], [s.low, api.href(s)], [low])}
<h1>${/ apps$/i.test(title_) ? 'are' : 'is'} ${esc(title_.toLowerCase())} down?</h1>
<p class="sb-answer" data-slot="answer" aria-live="polite"><b>${ans[0]}</b> ${ans[1]}</p>
<p class="sb-now" data-slot="now">${st === 'unknown' ? W.sentence(s, v) : `${s.from} marks ${esc(low)} as ${st === 'up' ? 'working' : st === 'down' ? 'down' : st === 'maintenance' ? 'under maintenance' : 'having trouble'}.${open.length ? ` an open notice names it: ${noticeLink(s, p, open[0], 80)}.` : ''}${st === 'up' && v.state !== 'up' && v.state !== 'quiet' && !open.length ? ` other parts of ${esc(s.low)} do have trouble.` : ''}`}</p>
<p class="sb-check"><span data-slot="check">${checkLine(v, now, asked)}</span><a href="${api.href(s)}">all of ${esc(s.low)}</a></p></header>
<div data-slot="scene">${D.ninety(bot, s, st, r.days, `the last 90 days of ${low}, one block a day. ${plural(r.touched, 'day')} had a notice`)}</div>
${reading(r.days, { first: `<i class="far">${dayName(r.days[0].day, false)}</i><i class="near">${dayName(r.days[45].day, false)}</i>`, say: `only the days on which a notice named ${esc(low)}.${r.known < DAYS ? ' dotted days are before the list starts.' : ''}`, last: 'today' })}
<div class="wrap sb-main"><section aria-labelledby="record"><h2 id="record">${r.count ? `a notice on ${r.touched} of ${r.known >= DAYS ? 'the last 90 days' : `${r.known} days`}` : 'quiet for 90 days'}</h2><div class="sb-say">${text.filter(Boolean).map((t) => `<p>${t}</p>`).join('')}</div></section>
${others.length ? `<section aria-labelledby="with"><h2 id="with">what fails with it</h2><ul class="sb-with">${others.slice(0, 7).map((o) => { const pg = p.partById.get(o.id), name = esc(small(o.name)); return `<li><span>${pg ? `<a href="/status/${s.id}/${pg.slug}">${name}</a>` : name}</span><meter min="0" max="${mine.length}" value="${o.n}">${o.n} of ${mine.length}</meter><em>${o.n} of ${mine.length}</em></li>`; }).join('')}</ul><p class="sb-fine">how many of the ${num(mine.length)} notices about ${esc(low)} also name the other part.</p></section>` : ''}</div>
<section class="wrap" aria-labelledby="latest"><h2 id="latest">every notice that named it</h2>${noticeRows(s, p, mine.slice(0, 25), { names: new Map([...p.names].filter(([id]) => id !== x.id)), year: true })}${mine.length > 25 ? `<p class="sb-fine">the 25 latest of ${num(mine.length)}.</p>` : ''}</section>
${source(s, d, m, { more: `<p>the list with the parts named goes back to ${date(start)}.</p>` })}</div>`;
    return { title, description: desc.slice(0, 165), body, updatedAt: Math.max(...mine.slice(0, 5).map((i) => i.end || i.up[0]?.[0] || i.at)), jsonLd: [ld(siteUrl, [['dusk bot', '/'], ['Status', FRONT], [s.name, api.href(s)], [W.plain(q.name), at]]), webPage(siteUrl, at, title, desc, mine[0].end || mine[0].at)], cacheSeconds: 60 };
  }

  // the service has a page of its own elsewhere on the site, and so may some of its parts: a month and a notice lead there
  const upTo = (s, p, list) => { if (!s.path) return ''; const to = new Map([[s.path, s.low]]); for (const i of list) for (const x of i.p || []) { const at = s.elsewhere?.get(p.names.get(x)); if (at) to.set(at, small(p.names.get(x))); } return `<p class="sb-text">and right now: ${[...to].map(([at, n]) => `<a href="${at}">is ${esc(n)} down?</a>`).join(' ')}</p>`; };

  // ---- one month ----
  function month(s, ym, { d, p, m, now }) {
    const x = p.months.get(ym); if (!x) return null;
    const a = monthStart(ym), b = monthEnd(ym), all = noticesOf(s, d), from = knownFrom(d), mine = all.filter((i) => i.at >= a && i.at < b), n = Math.round((b - a) / DAY), over = b <= now;
    const counted = asCounted(all, now), days = Array.from({ length: n }, (_, k) => dayFacts(counted, 0, Math.min(now, b), a + k * DAY)).map((q) => (q.day > now ? { ...q, n: 0, m: 0 } : q)), past = days.filter((q) => q.day <= now), r = { count: mine.length, known: past.length, touched: past.filter((q) => q.n).length, ...sums(mine, now) };
    const prev = monthOf(a - DAY), next = monthOf(b), had = prev && monthStart(prev) >= dayStart(from) ? { month: prev, count: all.filter((i) => monthOf(i.at) === prev).length } : null;
    const tops = byPart(mine, p.names), link = quoted(s, p), busiest = past.reduce((q, y) => (!q || y.n > q.n ? y : q), null), name = monthName(ym), at = `/status/${s.id}/${ym}`;
    const head = `${s.name} outages in ${W.cap(name)}`, title = [`${head}: ${mine.length} notices, day by day`, `${head}: ${mine.length} notices`].find((x) => x.length <= 65) || head, desc = `${plural(mine.length, 'notice')} from ${its(s.name)} status page in ${W.cap(name)}, on ${r.touched} of ${past.length} days${r.sized > 2 ? `. Half were over within ${span(r.typical)}` : ''}. Every one with its length and parts.`;
    const text = W.monthText(s, ym, r, had, { parts: tops, link, busiest, over });
    const nav = `<nav class="sb-turn" aria-label="other months">${p.months.has(prev) ? `<a href="/status/${s.id}/${prev}">${monthName(prev, false)}</a>` : '<span></span>'}${p.months.has(next) ? `<a href="/status/${s.id}/${next}">${monthName(next, false)}</a>` : '<span></span>'}</nav>`;
    const body = `<div class="sb" data-page="month">
<header class="sb-top wrap">${crumb(['status', FRONT], [s.low, api.href(s)], [name])}
<h1>${esc(s.low)} in ${name}</h1>
<p class="sb-answer"><b>${plural(mine.length, 'notice')}</b> on ${r.touched} of ${past.length} days.</p>
<p class="sb-now">${text[0]}</p></header>
<div>${D.month(bot, s, days, `${name}, one block a day. ${plural(r.touched, 'day')} had a notice`, now)}</div>
${reading(days, { first: dayName(a, false), say: 'one block is one day. a hole is a day with a notice, deeper when it lasted longer.', last: dayName(b - DAY, false) })}
<section class="wrap sb-record" aria-labelledby="sum"><h2 id="sum">what kind of month it was</h2><div class="sb-say">${text.slice(1).map((t) => `<p>${t}</p>`).join('')}</div>
${tops.length > 1 ? `<ul class="sb-with is-wide">${tops.slice(0, 8).map((t) => { const pg = p.partById.get(t.id), nm = esc(small(t.name)); return `<li><span>${pg ? `<a href="/status/${s.id}/${pg.slug}">${nm}</a>` : nm}</span><meter min="0" max="${mine.length}" value="${t.list.length}">${t.list.length}</meter><em>${t.list.length} of ${mine.length}</em></li>`; }).join('')}</ul>` : ''}</section>
<section class="wrap" aria-labelledby="all"><h2 id="all">every notice of the month</h2>${noticeRows(s, p, mine, { names: p.names })}${upTo(s, p, mine)}</section>
<div class="wrap">${nav}</div>
${source(s, d, m)}</div>`;
    return { title: W.cutTitle(title, 72), description: desc.slice(0, 165), body, updatedAt: x.at, jsonLd: [ld(siteUrl, [['dusk bot', '/'], ['Status', FRONT], [s.name, api.href(s)], [W.cap(name), at]]), webPage(siteUrl, at, title, desc, x.at)], cacheSeconds: over ? 3600 : 120 };
  }

  // ---- one notice ----
  function incident(s, slug, { d, v, p, m, now }) {
    const id = p.bySlug.get(slug), i = id && noticesOf(s, d).find((x) => x.id === id); if (!i) return null;
    const all = noticesOf(s, d), l = lengthOf(i), sized = all.filter((x) => lengthOf(x) !== null), longer = l === null ? 0 : sized.filter((x) => x.id !== i.id && lengthOf(x) < l).length, sameDay = all.filter((x) => dayStart(x.at) === dayStart(i.at)).length, open = i.end === null, t = small(i.title), at = `/status/${s.id}/${slug}`;
    const text = W.incidentText(s, i, { names: p.names, longer, sized: sized.length, sameDay, now }), ups = [...i.up].sort((a, b) => a[0] - b[0]);
    // the picture's steps: the first time each stage was named
    const steps = [{ at: i.at, stage: 'start', word: 'opened' }]; for (const [when, stage] of ups) { const word = { 'cause found': 'cause found', 'watching the fix': 'fix in', resolved: 'closed' }[stage]; if (word && when > steps.at(-1).at && !steps.some((x) => x.stage === stage)) steps.push({ at: when, stage, word }); }
    if (!open && steps.at(-1).stage !== 'resolved') steps.push({ at: Math.max(i.end, steps.at(-1).at + MIN), stage: 'resolved', word: 'closed' });
    const idx = all.indexOf(i), before = all.slice(idx + 1).find((x) => p.incidents.has(x.id) && !p.incidents.get(x.id).owner), after = all.slice(0, idx).reverse().find((x) => p.incidents.has(x.id) && !p.incidents.get(x.id).owner), beside = api.beside(s, i);
    const title = `${s.name}: ${W.cutTitle(i.title, Math.max(24, 65 - s.name.length - W.titleDay(i.at).length - 4))}, ${W.titleDay(i.at)}`, desc = named(W.describe(text.map(words)), { low: s.vendor, name: s.vendorName }, s);
    const story = (t_, k) => { const same = k && dayStart(t_) === dayStart(ups[k - 1][0]); return `<time datetime="${iso(t_)}" data-t="${same ? 'time' : 'full'}">${hm(t_)} utc${same ? '' : ` on ${dayName(t_, false)}`}</time>`; };
    const body = `<div class="sb" data-status="${s.id}" data-page="incident" data-rev="${open ? api.rev(v) : ''}" data-at="${v.checkedAt || 0}">
<header class="sb-top wrap">${crumb(['status', FRONT], [s.low, api.href(s)], [dayName(i.at)])}
<h1 class="is-title">${esc(t)}</h1>
<p class="sb-answer" data-slot="answer"><b>${open ? 'still open' : l === null ? 'closed.' : `over after ${span(l)}.`}</b></p>
<div class="sb-now sb-say" data-slot="now">${text.map((x) => `<p>${x}</p>`).join('')}</div>
<p class="sb-check"><a href="${esc(i.url)}" rel="nofollow noopener">read it on ${its(esc(s.vendor))} page</a></p></header>
<div data-slot="scene">${D.climb(bot, s, steps, { open, label: `the way out: ${steps.map((x) => `${x.word} at ${hm(x.at)}`).join(', ')} utc` })}</div>
<div class="wrap sb-main"><section aria-labelledby="story"><h2 id="story">what ${esc(s.vendor)} wrote</h2><ol class="sb-story" data-slot="history">${ups.map((u, k) => `<li><div>${story(u[0], k)}${u[1] ? `<b>${esc(u[1])}</b>` : ''}${k ? `<span>${span((u[0] - ups[0][0]) / MIN)} in</span>` : ''}</div><blockquote>${esc(W.cutTitle(u[2], 520))}</blockquote></li>`).join('')}</ol></section>
<div><section aria-labelledby="same"><h2 id="same">at the same time</h2>${beside.length ? `<ul class="sb-tiles is-one">${beside.map((o) => `<li><a href="${o.href}"><span>${esc(o.s.low)}</span><em>${o.min === 0 ? 'the same minute' : `${span(Math.abs(o.min))} ${o.min < 0 ? 'before' : 'after'}`}</em></a></li>`).join('')}</ul><p class="sb-fine">well-known services that opened a notice within 45 minutes of this one. that can be chance.</p>` : `<p class="sb-text">nobody else that we know of. ${num(api.watched(i.at))} well-known services have a list that covers that day, and none of them opened a notice within 45 minutes of this one.</p>`}</section>
<section aria-labelledby="now"><h2 id="now">${esc(s.low)} now</h2><ul class="sb-tiles is-one">${tile({ s, v })}</ul>${s.elsewhere?.size && (i.p || []).some((x) => s.elsewhere.has(p.names.get(x))) ? upTo(s, p, [i]) : ''}</section></div></div>
<div class="wrap"><nav class="sb-turn" aria-label="other notices">${before ? `<a href="/status/${s.id}/${p.incidents.get(before.id).slug}"><small>before</small>${esc(small(W.cutTitle(before.title, 70)))}</a>` : '<span></span>'}${after ? `<a href="/status/${s.id}/${p.incidents.get(after.id).slug}"><small>after</small>${esc(small(W.cutTitle(after.title, 70)))}</a>` : '<span></span>'}</nav></div>
${source(s, d, m)}</div>`;
    return { title, description: desc, body, updatedAt: ups.at(-1)?.[0] || i.end || i.at, jsonLd: [ld(siteUrl, [['dusk bot', '/'], ['Status', FRONT], [s.name, api.href(s)], [`Notice of ${dayName(i.at)}`, at]]), webPage(siteUrl, at, title, desc, ups.at(-1)?.[0] || i.at)], cacheSeconds: open ? 60 : 3600 };
  }

  // ---- all of them ----
  function front({ rows, now, checkedAt }) {
    const bad = rows.filter((r) => ['down', 'degraded'].includes(state(r.v))), minor = rows.filter((r) => state(r.v) === 'mostly'), lost = rows.filter((r) => state(r.v) === 'unknown').length, top = [...rows].sort((a, b) => b.demand - a.demand), by = (l) => [...l].sort((a, b) => b.demand - a.demand);
    const crowd = [...by(bad).slice(0, 7), ...top.filter((r) => !bad.includes(r))].slice(0, 15).sort((a, b) => a.s.id.localeCompare(b.s.id)), cats = Object.keys(CATS).filter((c) => rows.some((r) => r.s.cat === c));
    const since = (r) => { const i = r.v.open?.find((x) => x.stage !== 'watching the fix') || r.v.open?.[0]; return i; };
    const row = (r) => { const i = since(r); return `<li data-c="${r.s.cat}"><a href="${api.href(r.s)}"><span class="sb-who">${bot(r.s, state(r.v))}<b>${esc(r.s.low)}</b></span><span class="sb-is">${D.mark(state(r.v))}${SHORT[state(r.v)]}</span><span class="sb-what">${i ? esc(small(W.cutTitle(i.title, 84))) : esc(String(r.v.say || '').replace(/\.$/, ''))}</span><span class="sb-since">${i ? `since ${stamp(i.at)}` : ''}</span></a></li>`; };
    const known = (r) => `<li data-c="${r.s.cat}"><a href="${api.href(r.s)}"><span class="sb-who">${bot(r.s, state(r.v))}<b>${esc(r.s.low)}</b></span><span class="sb-is">${D.mark(state(r.v))}${SHORT[state(r.v)]}</span>${r.strip ? D.strip(r.strip) : '<span></span>'}<span class="sb-since">${r.last ? `last notice ${date(r.last, new Date(r.last).getUTCFullYear() !== new Date(now).getUTCFullYear())}` : 'no notice on record'}</span></a></li>`;
    const up = rows.length - bad.length - minor.length - lost, title = `Is it down? Live status of ${num(Math.floor(rows.length / 50) * 50)}+ apps and services`, desc = `What is broken right now, read from ${num(rows.length)} companies' own status pages: GitHub, Discord, Reddit, Cloudflare, Zoom, Fortnite and more. Search one, or see its past outages.`;
    const body = `<div class="sb sb-front" data-status="all" data-rev="${api.revAll()}" data-at="${checkedAt || 0}">
<header class="sb-top wrap">${crumb(['status'])}
<h1>is it down?</h1>
<p class="sb-answer" data-slot="answer" aria-live="polite">${bad.length ? `<b>${num(bad.length)} ${bad.length === 1 ? 'service has' : 'services have'}</b> real trouble right now.` : '<b>nothing big</b> is broken right now.'}</p>
<p class="sb-now" data-slot="now">${num(rows.length)} services, each read from the company's own status page. ${num(up)} look fine${minor.length ? `, ${num(minor.length)} have trouble with a smaller part` : ''}${lost ? `, ${num(lost)} have not answered us lately` : ''}.</p>
<form class="sb-find" role="search" data-find><label for="q" class="vh">find a service</label><input id="q" type="search" placeholder="type a name, like github or zoom" autocomplete="off" spellcheck="false" enterkeyhint="search"><p data-hits aria-live="polite"></p><ul data-found></ul></form></header>
<div data-slot="scene">${D.crowd(bot, crowd.map((r) => ({ s: r.s, state: state(r.v), href: api.href(r.s), label: `${r.s.low}: ${SHORT[state(r.v)]}` })))}</div>
<section class="wrap sb-broken" aria-labelledby="broken"><h2 id="broken">broken right now</h2><div class="sb-chips" data-chips hidden><button type="button" aria-pressed="true" data-cat="">everything</button>${cats.map((c) => `<button type="button" aria-pressed="false" data-cat="${c}">${CHIP[c] || CATS[c]}</button>`).join('')}</div>
<ul class="sb-rows" data-slot="broken">${bad.length ? by(bad).map(row).join('') : '<li class="is-empty">no company reports real trouble at the moment.</li>'}</ul><p class="sb-fine" data-none hidden>nothing big in this group.</p>
${minor.length ? `<h3>a smaller part has trouble</h3><ul class="sb-rows is-short" data-slot="minor">${by(minor).map(row).join('')}</ul>${minor.length > 12 ? `<p><button type="button" class="sb-btn" data-more hidden>show all ${num(minor.length)}</button></p>` : ''}` : ''}</section>
<section class="wrap sb-asked" aria-labelledby="asked"><h2 id="asked">the ones people ask about most</h2><p class="sb-text">the strip is the last 90 days. a dip is a day with a notice.</p><ul class="sb-rows is-known" data-slot="asked">${top.slice(0, 40).map(known).join('')}</ul></section>
<section class="wrap sb-beside" aria-labelledby="beside"><h2 id="beside">put two side by side</h2><p class="sb-text">same 90 days, same rules: how often each one broke and how fast it was fixed.</p><p>${api.topPairs().map((q) => button(q.href, `${esc(q.a.low)} or ${esc(q.b.low)}`)).join(' ')} ${button('/status/compare', 'any two')}</p></section>
<section class="wrap sb-dir" aria-labelledby="dir" data-dir>${D.marks}<h2 id="dir">every one we read</h2>${cats.map((c) => { const l = rows.filter((r) => r.s.cat === c).sort((a, b) => a.s.low.localeCompare(b.s.low)); return `<div data-c="${c}"><h3 id="${c}">${CATS[c]} <span>${num(l.length)}</span></h3><ul>${l.map((r) => { const k = keyOf(r.s); return `<li><a href="${api.href(r.s)}"${k ? ` data-k="${esc(k)}"` : ''}>${D.tiny(state(r.v))}${esc(r.s.low)}</a></li>`; }).join('')}</ul></div>`; }).join('')}</section>
<section class="wrap sb-from" aria-labelledby="from"><h2 id="from">how to read this</h2><p>we only repeat what a company publishes on its own status page. we do not test the services, and we take no reports from visitors. the most looked for are read every 5 minutes, the next ones every 30 minutes and the rest every 3 hours. any of them is read every 5 minutes while it has trouble, and again when somebody opens its page. an answer older than twice its time no longer counts: the page then says that it cannot tell.</p><p>partly down means a third of a service's parts have trouble, or a critical notice is open. mostly up means a smaller piece has trouble. some companies post notices only; for those the best answer is that none is open.</p><p>names belong to their owners, and dusk bot has no tie to any of them. the whole list as data: <a href="/status/all.json">json</a>.</p></section></div>`;
    return { title, description: desc.slice(0, 165), body, updatedAt: checkedAt, card: 'status', jsonLd: [ld(siteUrl, [['dusk bot', '/'], ['Status', FRONT]]), webPage(siteUrl, FRONT, title, desc, checkedAt)], cacheSeconds: 30 };
  }
  // other words people may type for it: its address when that is not its name, and what it was called before
  const keyOf = (s) => [s.name.toLowerCase() === s.low ? '' : s.name.toLowerCase(), s.site.replace(/^www\./, '').split('.')[0] === s.low ? '' : s.site.replace(/^www\./, ''), s.also || ''].filter(Boolean).join(' ');

  // ---- two of them ----
  // both lists in one table of months, only the months both of them cover
  function monthPairs(A, B, now) { const a = lastMonths(A.s, A.mine, knownFrom(A.d), now), b = new Map(lastMonths(B.s, B.mine, knownFrom(B.d), now).map((m) => [m.month, m])); return a.filter((m) => m.whole && b.get(m.month)?.whole).map((m) => ({ month: m.month, a: m.count, b: b.get(m.month).count })); }
  // two rivals people choose between, at an address of their own
  function versus(a, b, now) {
    const side = (x) => { const mine = noticesOf(x.s, x.d); return { ...x, mine, r: record(mine, knownFrom(x.d), now) }; }, A = side(a), B = side(b), at = `/status/${A.s.id}-vs-${B.s.id}`;
    if (!worthComparing(A.r, B.r)) return null;
    const rate = (x) => x.r.touched / x.r.known, close = Math.abs(rate(A) - rate(B)) < 0.012, less = rate(A) <= rate(B) ? A : B, more = less === A ? B : A, months = monthPairs(A, B, now), n = (x) => esc(x.s.low);
    const say = [`${n(A)} had a notice on ${A.r.touched} of ${A.r.known >= DAYS ? 'the last 90 days' : `${A.r.known} days`}, ${n(B)} on ${B.r.touched}${B.r.known === A.r.known ? '' : ` of ${B.r.known}`}.`];
    if (A.r.sized > 2 && B.r.sized > 2) { const [q, l] = A.r.typical <= B.r.typical ? [A, B] : [B, A]; say.push(l.r.typical > q.r.typical * 1.25 ? `${n(q)} closes its notices sooner: half are over within ${span(q.r.typical)}, against ${span(l.r.typical)} for ${n(l)}.` : `both take about as long to close one: half are over within ${span(q.r.typical)} at ${n(q)} and ${span(l.r.typical)} at ${n(l)}.`); }
    if (A.r.count > 2 && B.r.count > 2 && A.r.rated === A.r.count && B.r.rated === B.r.count) say.push(`${n(A)} rated ${A.r.grave ? count(A.r.grave) : 'none'} of its ${num(A.r.count)} notices major or critical, ${n(B)} ${B.r.grave ? count(B.r.grave) : 'none'} of ${num(B.r.count)}.`);
    if (months.length > 3) { const wins = months.filter((m) => (less === A ? m.a < m.b : m.b < m.a)).length; if (wins > months.length / 2) say.push(`the longer view agrees: ${n(less)} had fewer notices in ${count(wins)} of the last ${count(months.length)} full months.`); else if (!close) say.push(`the longer view is less clear: ${n(less)} had fewer notices in ${wins ? `only ${count(wins)}` : 'none'} of the last ${count(months.length)} full months.`); }
    const both = A.mine.flatMap((i) => B.mine.filter((j) => Math.abs(i.at - j.at) < 2 * 3.6e6).map((j) => [i, j])).filter(([i]) => now - i.at < 366 * DAY), topOf = (x) => byPart(x.r.list, x.p.names).filter((t) => small(t.name) !== x.s.low && t.list.length > 1).slice(0, 4);
    const tops = [topOf(A), topOf(B)], title = `${A.s.name} vs ${B.s.name}: which one is down more often?`, desc = named(W.describe([words(say[0]), words(say[1] || ''), 'From each company\'s own status page.']), A.s, B.s);
    const col = (x, t) => `<div><h3>${n(x)}</h3>${t.length ? `<ul class="sb-with">${t.map((q) => { const pg = x.p.partById.get(q.id), nm = esc(small(q.name)); return `<li><span>${pg ? `<a href="/status/${x.s.id}/${pg.slug}">${nm}</a>` : nm}</span><meter min="0" max="${x.r.count}" value="${q.list.length}">${q.list.length}</meter><em>${q.list.length} of ${x.r.count}</em></li>`; }).join('')}</ul>` : `<p class="sb-text">${x.r.count > 1 ? 'its notices do not name one part more than once.' : 'too few notices to tell.'}</p>`}</div>`;
    const body = `<div class="sb" data-page="versus"><header class="sb-top wrap">${crumb(['status', FRONT], [`${A.s.low} or ${B.s.low}`])}
<h1>${n(A)} or ${n(B)}: which one breaks less?</h1><p class="sb-answer">${close ? '<b>about the same.</b>' : `<b>${n(less)},</b> lately.`}</p><div class="sb-now sb-say">${say.map((x) => `<p>${x}</p>`).join('')}</div></header>
<div class="sb-versus">${[A, B].map((x) => `<div><h2 class="wrap"><a href="${api.href(x.s)}">${n(x)}</a> <span>${SHORT[state(x.v)]}</span></h2>${D.ninety(bot, x.s, state(x.v), x.r.days, `${x.s.low}, the last ${x.r.known} days, one block a day. ${plural(x.r.touched, 'day')} had a notice`)}</div>`).join('')}</div>
<section class="wrap sb-record" aria-labelledby="numbers"><h2 id="numbers">the same 90 days in numbers</h2>${numbers(A, B)}<p class="sb-fine">a company that posts every small thing looks worse here than one that stays silent. read the counts with that in mind.</p></section>
${months.length > 2 ? `<section class="wrap sb-record" aria-labelledby="months"><h2 id="months">month by month</h2><div class="sb-table is-pair"><table><thead><tr><th scope="col"><span class="vh">month</span></th><th scope="col">${n(A)}</th><th scope="col">${n(B)}</th></tr></thead><tbody>${[...months].reverse().map((m) => `<tr><th scope="row">${monthName(m.month)}</th>${[[A, m.a], [B, m.b]].map(([x, c]) => `<td>${x.p.months.has(m.month) ? `<a href="/status/${x.s.id}/${m.month}">${c}</a>` : c}</td>`).join('')}</tr>`).join('')}</tbody></table></div><p class="sb-fine">notices that began in each month both lists cover.</p></section>` : ''}
${tops[0].length || tops[1].length ? `<section class="wrap" aria-labelledby="what"><h2 id="what">what breaks</h2><div class="sb-two">${col(A, tops[0])}${col(B, tops[1])}</div><p class="sb-fine">the parts named most in the last 90 days.</p></section>` : ''}
<section class="wrap" aria-labelledby="same"><h2 id="same">both at once</h2>${both.length ? `<p class="sb-text">${both.length === 1 ? 'once' : `${count(both.length)} times`} in the past year each of them opened a notice within two hours of the other. that can be chance, or something they both stand on.${both.length > 5 ? ' these are the latest five.' : ''}</p><ul class="sb-notices">${both.slice(0, 5).map(([i, j]) => `<li><time datetime="${iso(i.at)}" data-t="day">${dayName(i.at)}</time><div>${noticeLink(A.s, A.p, i, 90)}<span>${n(A)}</span></div><em></em></li><li><time datetime="${iso(j.at)}" data-t="day">${dayName(j.at)}</time><div>${noticeLink(B.s, B.p, j, 90)}<span>${n(B)}</span></div><em></em></li>`).join('')}</ul>` : `<p class="sb-text">in the lists we have, neither of them opened a notice within two hours of the other.</p>`}</section>
<section class="wrap sb-near" aria-labelledby="more"><h2 id="more">more pairs</h2><p>${[...api.pairsOf(A.s), ...api.pairsOf(B.s)].filter((q) => q.href !== at).slice(0, 8).map((q) => button(q.href, `${esc(q.a.low)} or ${esc(q.b.low)}`)).join(' ')} ${button('/status/compare', 'any two')}</p></section>
<section class="wrap sb-from" aria-labelledby="from"><h2 id="from">where this comes from</h2><p>we read ${A.s.from} (<a href="${esc(A.s.url)}" rel="noopener">${esc(new URL(A.s.url).hostname)}</a>) ${W.often(api.every(A.s))} and ${B.s.from} (<a href="${esc(B.s.url)}" rel="noopener">${esc(new URL(B.s.url).hostname)}</a>) ${W.often(api.every(B.s))}. we do not test either service ourselves, and dusk bot has no tie to them.</p></section></div>`;
    return { title, description: desc, body, updatedAt: Math.max(movedAt(A.mine, A.d), movedAt(B.mine, B.d)), jsonLd: [ld(siteUrl, [['dusk bot', '/'], ['Status', FRONT], [`${A.s.name} vs ${B.s.name}`, at]]), webPage(siteUrl, at, title, desc, Math.max(movedAt(A.mine, A.d), movedAt(B.mine, B.d)))], cacheSeconds: 600 };
  }
  const numbers = (A, B) => { const cell = (f) => `<td>${f(A)}</td><td>${f(B)}</td>`; return `<div class="sb-table is-pair"><table><thead><tr><th scope="col"><span class="vh">measure</span></th><th scope="col">${esc(A.s.low)}</th><th scope="col">${esc(B.s.low)}</th></tr></thead><tbody>
<tr><th scope="row">notices</th>${cell((x) => (x.r.known ? num(x.r.count) : '-'))}</tr><tr><th scope="row">days with one</th>${cell((x) => (x.r.known ? num(x.r.touched) : '-'))}</tr><tr><th scope="row">rated major or critical</th>${cell((x) => (x.r.count && x.r.rated === x.r.count ? num(x.r.grave) : '-'))}</tr><tr><th scope="row">half were over within</th>${cell((x) => (x.r.typical === null ? '-' : span(x.r.typical)))}</tr><tr><th scope="row">longest</th>${cell((x) => (x.r.longest ? span(lengthOf(x.r.longest)) : '-'))}</tr><tr><th scope="row">parts on its page</th>${cell((x) => (x.v.parts ? num(x.v.parts.length) : 'none'))}</tr><tr><th scope="row">days on record</th>${cell((x) => num(x.r.known))}</tr></tbody></table></div>`; };
  function compare(a, b, options, now) {
    const side = (x) => { if (!x) return null; const mine = noticesOf(x.s, x.d), r = record(mine, knownFrom(x.d), now); return { ...x, r, mine }; }, A = side(a), B = side(b);
    const pick = (n, x) => `<label>${n === 'a' ? 'one' : 'the other'}<select name="${n}">${options.map((s) => `<option value="${s.id}"${x?.s.id === s.id ? ' selected' : ''}>${esc(s.low)}</option>`).join('')}</select></label>`;
    const form = `<form class="sb-pick" action="/status/compare" method="get" data-pick-form>${pick('a', A)}${pick('b', B)}<button class="sb-btn is-dark">compare</button></form>`;
    const names = A && B ? `${A.s.low} and ${B.s.low}` : 'two services', title = A && B ? `${A.s.name} and ${B.s.name}: outages side by side` : 'Compare two services by their outages', desc = A && B ? `The last 90 days of ${A.s.name} and ${B.s.name} beside each other: notices, days touched, typical and longest length, from each company's own status page.` : 'Pick two services and see their last 90 days beside each other, from each company\'s own status page.';
    let main = '';
    if (A && B) {
      const both = Math.min(A.r.known, B.r.known), fair = both >= DAYS;
      const rate = (q) => q.r.touched / Math.max(1, q.r.known), less = Math.abs(rate(A) - rate(B)) < 0.005 ? null : rate(A) < rate(B) ? A : B, more = less === A ? B : A;
      main = `<header class="sb-top wrap">${crumb(['status', FRONT], ['compare'])}<h1>${esc(names)}</h1><p class="sb-answer">${!both ? '<b>not enough</b> on record to compare.' : less ? `<b>${esc(less.s.low)}</b> has fewer bad days.` : '<b>as many</b> bad days each.'}</p><p class="sb-now">${both ? `${esc(A.s.low)} had a notice on ${A.r.touched} of ${A.r.known} days, ${esc(B.s.low)} on ${B.r.touched} of ${B.r.known}.${less && more.r.count ? ` a company that posts every small thing looks worse here than one that stays silent, so read it with that in mind.` : ''}` : 'one of them hands out no list of past notices.'}</p>${form}</header>
<div class="sb-versus">${[A, B].map((x) => `<div><h2 class="wrap"><a href="${api.href(x.s)}">${esc(x.s.low)}</a> <span>${SHORT[state(x.v)]}</span></h2>${D.ninety(bot, x.s, state(x.v), x.r.days, `${x.s.low}, the last ${x.r.known} days`)}</div>`).join('')}</div>
<section class="wrap sb-record" aria-labelledby="numbers"><h2 id="numbers">the same 90 days in numbers</h2>${numbers(A, B)}${fair ? '' : '<p class="sb-fine">the two lists do not reach back equally far, so compare the shares and not the counts.</p>'}</section>`;
    } else main = `<header class="sb-top wrap">${crumb(['status', FRONT], ['compare'])}<h1>compare</h1><p class="sb-answer">which one <b>breaks less?</b></p><p class="sb-now">pick two. you get their last 90 days, one above the other.</p>${form}</header>`;
    return { title, description: desc.slice(0, 165), canonical: '/status/compare', body: `<div class="sb" data-page="compare">${main}</div>`, updatedAt: null, cacheSeconds: 300 };
  }
  return { service, part, month, incident, front, compare, versus, state };
}

// ---- data for other people's pages and programs ----
const CODE = { quiet: 'no_open_notice', watching: 'fix_being_watched', mostly: 'mostly_up' };
export const code = (s) => CODE[s] || s;
export function serviceJson(s, { d, v, p, m, now, href, rev, every }) {
  const mine = noticesOf(s, d), r = record(mine, knownFrom(d), now), st = v.stale ? 'unknown' : v.state, out = (i) => ({ title: i.title, url: i.url, page: p.incidents.has(i.id) ? `${SITE}/status/${p.incidents.get(i.id).owner || s.id}/${p.incidents.get(i.id).slug}` : null, started_at: iso(i.at), ended_at: i.end === null || i.unsure ? null : iso(i.end), open: i.end === null, rated: i.impact || null, parts: (i.p || []).map((x) => p.names.get(x)).filter(Boolean) });
  return { id: s.id, name: s.name, state: code(st), answer: W.answer(s.low, v).join(' '), checked_at: v.checkedAt ? iso(v.checkedAt) : null, stale: v.stale, last_known_state: code(v.last), read_every_minutes: Math.round(every / 60000), rev, page: SITE + href, official_page: s.url, parts: (v.parts || []).map((x) => ({ name: x.name, group: x.group || null, state: v.stale ? 'unknown' : x.state })), open: v.open.map(out), planned: (d.planned || []).slice(0, 10).map((i) => ({ title: i.title, url: i.url, from: iso(i.at), until: i.until ? iso(i.until) : null })), last_90_days: { days_on_record: r.known, notices: r.count, days_with_a_notice: r.touched, typical_minutes: r.typical === null ? null : Math.round(r.typical), longest_minutes: r.longest ? lengthOf(r.longest) : null }, recent: mine.slice(0, 10).map(out), watching_since: m.since ? iso(m.since) : null, note: 'read from the company\'s own status page. dusk bot does not test the service and is not affiliated with it.' };
}
const x = (v) => esc(v).replace(/&#39;/g, '&apos;');
export function serviceRss(s, { d, p, href }) {
  const mine = noticesOf(s, d).slice(0, 40), all = mine.flatMap((i) => [{ i, at: i.at, end: false }, ...(i.end !== null && !i.unsure ? [{ i, at: i.end, end: true }] : [])]).sort((a, b) => b.at - a.at).slice(0, 60);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>${x(s.low)} status</title><link>${SITE}${href}</link><atom:link href="${SITE}/status/${s.id}.xml" rel="self" type="application/rss+xml"/><description>notices from the company's own status page, read by dusk bot, which is not affiliated with it</description><language>en</language>\n${all.map(({ i, at, end }) => `<item><title>${x(`${i.title}${end ? ` (over after ${span((i.end - i.at) / MIN)})` : ''}`)}</title><link>${x(p.incidents.has(i.id) ? `${SITE}/status/${p.incidents.get(i.id).owner || s.id}/${p.incidents.get(i.id).slug}` : i.url)}</link><guid isPermaLink="false">${x(`${s.id}:${i.id}:${end ? 'end' : 'start'}`)}</guid><pubDate>${new Date(at).toUTCString()}</pubDate><description>${x(i.up[0]?.[2] || i.title)}</description></item>`).join('\n')}\n</channel></rss>\n`;
}
// planned work as a calendar
export function serviceIcs(s, { d }) {
  const t = (n) => new Date(n).toISOString().replace(/[-:]|\.\d{3}/g, ''), e = (v) => W.plain(v).replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\r?\n/g, ' '), fold = (l) => { const out = []; let r = l; while (Buffer.byteLength(r) > 73) { let n = 73; while (Buffer.byteLength(r.slice(0, n)) > 73) n--; out.push(r.slice(0, n)); r = ` ${r.slice(n)}`; } out.push(r); return out.join('\r\n'); };
  return `${['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//dusk bot//status//EN', `X-WR-CALNAME:${e(s.name)} planned work`, 'REFRESH-INTERVAL;VALUE=DURATION:PT6H', ...(d.planned || []).slice(0, 60).flatMap((i) => ['BEGIN:VEVENT', `UID:${s.id}-${i.id}@dusk.bot`, `DTSTAMP:${t(i.up[0]?.[0] || i.at)}`, `DTSTART:${t(i.at)}`, `DTEND:${t(i.until || i.at + 3.6e6)}`, `SUMMARY:${e(`${s.name}: ${i.title}`)}`, `URL:${i.url}`, 'END:VEVENT']), 'END:VCALENDAR'].map(fold).join('\r\n')}\r\n`;
}
export { DEPTHS, depth };
