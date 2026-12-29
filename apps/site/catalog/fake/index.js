// a made-up family for the tests and the load numbers. it is also the shortest example of what a family is
import fs from 'node:fs';
import path from 'node:path';

export function createFamily({ dataDir, siteUrl, asset, now }) {
  const css = asset('fake.css'), js = asset('fake.js');
  let count = 0, at = null, things = [], silent = [];
  const page = (n) => `/fake/thing-${n}`, day = (n) => Date.UTC(2026, 11, 1 + (n % 28));
  const numberOf = (p) => { const m = /^\/fake\/thing-([1-9]\d{0,6})$/.exec(p); return m && Number(m[1]) <= count ? Number(m[1]) : null; };
  return {
    id: 'fake',
    start() { try { count = JSON.parse(fs.readFileSync(path.join(dataDir, 'fake.json'), 'utf8')).count; } catch { count = 50; }
      try { silent = JSON.parse(fs.readFileSync(path.join(dataDir, 'silent.json'), 'utf8')); } catch { silent = []; }
      // as much kept in memory as a real family has: a record of its own for every page
      things = Array.from({ length: count }, (_, i) => ({ name: `thing ${i + 1}`, group: `g${i % 10}`, parts: Array.from({ length: 12 }, (_, k) => (i * 31 + k * 7) % 97), note: `made-up words about thing ${i + 1}` })); at = now(); },
    stop() {},
    health: () => ({ ok: true, updatedAt: at, note: `${count} things` }),
    // thing 5 was called was-5 once
    former: (p) => (p === '/fake/thing-5' ? ['/fake/was-5'] : []),
    heard: (p) => { const n = numberOf(p), quiet = silent.includes(n); const at = now() - (quiet ? 9 * 864e5 : 0); return n ? { at, fresh: !quiet, feeds: [{ id: `f${n}`, by: `h${n}`, at, fresh: !quiet, failed: quiet }] } : null; },
    owns: (p) => p === '/fake' || /^\/fake\/[a-z0-9-]+$/.test(p),
    render(p, { query }) {
      if (p === '/fake/was-5') return { redirect: '/fake/thing-5' };
      if (p === '/fake/old-name') return { redirect: '/fake/thing-1' };
      if (p === '/fake/broken') throw new Error('made to fail');
      if (p === '/fake/hang') for (;;);
      if (/^\/fake\/slow-\d+$/.test(p)) { const end = Date.now() + 60; while (Date.now() < end); return { title: 'Slow', description: 'Slow.', body: '<h1>slow</h1>', cacheSeconds: 60 }; }
      if (p === '/fake/hungry') { const all = []; for (;;) all.push(Array(1e5).fill(Math.random())); }
      const n = p === '/fake' ? 0 : numberOf(p);
      if (n === null) return null;
      const rows = Array.from({ length: 60 }, (_, i) => `<tr><th scope="row">part ${i}</th><td>${(n * 31 + i * 7) % 97}</td><td>${(n + i) % 13} hours of made-up numbers</td></tr>`).join('');
      return { title: n ? `Thing ${n}: its made-up numbers` : 'Every made-up thing', description: `A page the tests use, number ${n}.`, body: `<div class="wrap fake"><h1>thing ${n}${query.q ? ` for ${query.q.replace(/[^\w ]/g, '')}` : ''}</h1><p>this page only exists in tests. ${n ? things[n - 1].note : `${count} of them`}.</p><table>${rows}</table><p><a href="${page((n % count) + 1)}">the next thing</a></p></div>`, styles: [css], scripts: [js], jsonLd: { '@context': 'https://schema.org', '@type': 'WebPage', url: siteUrl + p }, updatedAt: n ? day(n) : at, cacheSeconds: 60 };
    },
    *list() { for (let n = 1; n <= count; n++) yield { path: page(n), score: count - n, family: 'fake', updatedAt: day(n), group: `g${n % 10}` }; },
    files: (p) => { const m = /^(\/fake\/thing-\d+)\.json$/.exec(p), n = m && numberOf(m[1]); return n ? { type: 'application/json; charset=utf-8', body: JSON.stringify({ n }), cacheSeconds: 30 } : null; },
  };
}
