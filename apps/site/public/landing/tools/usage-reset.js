// the usage reset helper (/tools/usage-reset): when a five-hour period and a weekly limit end, from the times typed in.
// everything stays in this browser. the sums at the top have no page in them, so the tests can run them alone
{
const FIVE = 5 * 3600e3;
// "18:40" is the last 18:40 there was. up to an hour ahead is a clock that runs fast or a message about to be sent, so it
// stays today; later than that belongs to yesterday
const lastTime = (hhmm, now) => { const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm); if (!m) return null; const d = new Date(now); d.setHours(Number(m[1]), Number(m[2]), 0, 0); if (d - now > 36e5) d.setDate(d.getDate() - 1); return d; };
const nextWeekly = (day, hhmm, now) => { const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm); if (!m || day === '') return null; const d = new Date(now); d.setDate(d.getDate() + ((Number(day) - d.getDay() + 7) % 7)); d.setHours(Number(m[1]), Number(m[2]), 0, 0); if (d <= now) d.setDate(d.getDate() + 7); return d; };
const left = (ms) => { const m = Math.max(1, Math.ceil(ms / 60000)), d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), r = m % 60; return d ? `${d} ${d === 1 ? 'day' : 'days'}${h ? ` ${h} h` : ''}` : h ? `${h} h${r ? ` ${r} min` : ''}` : `${r} min`; };
globalThis.duskReset = { lastTime, nextWeekly, left, FIVE };

const form = globalThis.document?.querySelector('[data-reset]');
if (form) {
  const KEY = 'dusk-usage-reset', f = form.elements, big = form.querySelector('[data-big]'), small = form.querySelector('[data-small]'), week = form.querySelector('[data-week]'), ics = form.querySelector('[data-ics]'), scene = form.querySelector('[data-scene]'), ground = form.querySelector('[data-ground]'), who = form.querySelector('[data-who]');
  const PLANS = { claude: [['five', 'free, pro, max or team'], ['five-ultra', 'ultra, not verified'], ['weekly', 'ultra, verified']], codex: [['five', 'plus or business standard'], ['weekly', 'pro or business premium']], chatgpt: [['five', 'plus or business standard'], ['weekly', 'pro or business premium']] };
  // each company starts the clock in its own way
  const CLOCK = { claude: ['first message sent at', 'after your first message.', 'the next five hours start with your next message.', ''], openai: ['first request that used the allowance', 'after the first request that uses the allowance.', 'the next five hours start with your next request that uses the allowance.', ' text replies on instant do not start it. on plus with separate chat limits, only work and codex do.'] };
  const label = form.querySelector('[data-label]'), rule = () => CLOCK[f.ai.value === 'claude' ? 'claude' : 'openai'];
  let started = null, done = false, mood = '';
  const hm = (d) => d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const say = (el, strong, rest) => { const b = document.createElement('b'); b.textContent = strong; el.replaceChildren(b, ` ${rest}`); };
  const near = (d, now) => (d.toDateString() === now.toDateString() ? '' : ' tomorrow');
  const plans = () => { const keep = f.plan.value; f.plan.replaceChildren(...PLANS[f.ai.value].map(([v, t]) => Object.assign(document.createElement('option'), { value: v, textContent: t }))); f.plan.value = PLANS[f.ai.value].some(([v]) => v === keep) ? keep : 'five'; if (label) label.textContent = rule()[0]; };
  // the five hours as ground: 100 blocks of three minutes, every other hour a shade darker, laid as they pass, up to where the bot is waiting
  const draw = (part) => { const n = Math.round(part * 100), at = (i) => `M${i * 7} `, t = ['', ''], s = ['', '']; let b = ''; for (let i = 0; i < 100; i++) { if (i < n) { const hour = Math.floor(i / 20) % 2; t[hour] += `${at(i)}112h7v8h-7z`; s[hour] += `${at(i)}120h7v40h-7z`; } b += `${at(i)}160h7v16h-7z`; } b += 'M700 160h148v16h-148z'; t[1] += 'M700 112h148v8h-148z'; s[1] += 'M700 120h148v40h-148z';
    ground.replaceChildren(...[['g-t0', t[0]], ['g-t1', t[1]], ['g-s0', s[0]], ['g-s1', s[1]], ['g-b', b]].map(([c, d]) => { const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('class', c); p.setAttribute('d', d); return p; })); };
  const pose = (next) => { if (next === mood) return; const first = !mood; mood = next; scene.classList.toggle('is-up', next === 'up'); scene.classList.toggle('is-down', next !== 'up'); window.duskBots?.state(who, next === 'up' ? (first ? 'idle' : 'waking') : 'sleeping'); };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ ai: f.ai.value, plan: f.plan.value, started: started && +started, day: f.day.value, at: f.at.value })); } catch {} };
  const tick = () => {
    const now = new Date(), five = f.plan.value !== 'weekly';
    f.started.disabled = !five; form.querySelector('[data-now]').disabled = !five;
    let ends = null;
    if (!five) { say(big, 'no five-hour limit', 'on this plan.'); small.textContent = 'only the weekly one counts. fill it in below.'; draw(1); pose('up'); } else if (!started) { say(big, 'five hours', rule()[1]); small.textContent = `type the time above to see yours.${rule()[3]}`; draw(0); pose('down'); } else {
      ends = new Date(+started + FIVE); done = ends <= now;
      if (done) { say(big, 'it is back.', `it reset at ${hm(ends)}.`); small.textContent = rule()[2]; draw(1); pose('up'); } else { say(big, `at ${hm(ends)}${near(ends, now)}.`, `${left(ends - now)} to go.`); small.textContent = `counted from ${hm(started)}. if you also used up the weekly limit, that one still has to end.`; draw(1 - (ends - now) / FIVE); pose('down'); }
    }
    const w = nextWeekly(f.day.value, f.at.value, now);
    week.textContent = w ? `your weekly limit resets on ${w.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' }).toLowerCase()} at ${hm(w)}, in ${left(w - now)}.` : '';
    ics.disabled = !(ends && !done) && !w;
    return { ends: ends && !done ? ends : null, w };
  };
  form.addEventListener('change', (e) => { if (e.target.name === 'ai') plans(); if (e.target.name === 'started') started = lastTime(f.started.value, new Date()); save(); tick(); });
  form.addEventListener('submit', (e) => e.preventDefault());
  form.querySelector('[data-now]').addEventListener('click', () => { started = new Date(); f.started.value = `${String(started.getHours()).padStart(2, '0')}:${String(started.getMinutes()).padStart(2, '0')}`; save(); tick(); });
  form.querySelector('[data-forget]').addEventListener('click', () => { try { localStorage.removeItem(KEY); } catch {} started = null; form.reset(); plans(); tick(); });
  ics.addEventListener('click', () => {
    const { ends, w } = tick(), z = (d) => d.toISOString().replace(/[-:]|\.\d{3}/g, ''), name = f.ai.value;
    const event = (d, what) => `BEGIN:VEVENT\r\nUID:${+d}-${what.replace(/\W/g, '')}@usage-reset\r\nDTSTAMP:${z(new Date())}\r\nDTSTART:${z(d)}\r\nDURATION:PT5M\r\nSUMMARY:${name}: ${what}\r\nBEGIN:VALARM\r\nACTION:DISPLAY\r\nTRIGGER:PT0M\r\nDESCRIPTION:${name}: ${what}\r\nEND:VALARM\r\nEND:VEVENT\r\n`;
    const body = `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//usage reset//EN\r\n${ends ? event(ends, 'five-hour limit resets') : ''}${w ? event(w, 'weekly limit resets') : ''}END:VCALENDAR\r\n`;
    const url = URL.createObjectURL(new Blob([body], { type: 'text/calendar' })), a = Object.assign(document.createElement('a'), { href: url, download: `${name}-reset.ics` });
    a.click(); setTimeout(() => URL.revokeObjectURL(url), 5000);
  });
  plans();
  try { const k = JSON.parse(localStorage.getItem(KEY)); if (k && PLANS[k.ai]) { f.ai.value = k.ai; plans(); if (k.plan) f.plan.value = k.plan; f.day.value = k.day || ''; f.at.value = k.at || ''; if (k.started && Date.now() - k.started < 864e5) { started = new Date(k.started); f.started.value = `${String(started.getHours()).padStart(2, '0')}:${String(started.getMinutes()).padStart(2, '0')}`; } } } catch {}
  tick(); setInterval(tick, 15000);
}
}
