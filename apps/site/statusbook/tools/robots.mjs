// the rules for everybody (*) in a robots.txt: may we read this path
export function allowed(robots, p) {
  let mine = false, best = '', ok = true, last = '';
  for (const line of String(robots || '').split('\n')) {
    const m = /^\s*(user-agent|disallow|allow)\s*:\s*([^#]*)/i.exec(line); if (!m) continue; const k = m[1].toLowerCase(), v = m[2].trim();
    if (k === 'user-agent') { mine = last === 'user-agent' ? mine || v === '*' : v === '*'; last = k; continue; }
    last = k; if (!mine || !v) continue;
    const re = new RegExp(`^${v.replace(/[.+?^{}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\\\$$|\$$/, '$')}`);
    if (re.test(p) && v.length >= best.length) { ok = k === 'allow' || (v.length === best.length && ok); best = v; }
  }
  return ok;
}
