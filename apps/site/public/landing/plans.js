// the ai plan pages: headings that sort the index, and the api calculator. both tables are complete without this file
for (const table of document.querySelectorAll('table[data-sortable]')) {
  const heads = [...table.tHead.rows[0].cells], body = table.tBodies[0];
  const value = (row, i) => { const c = row.cells[i]; return c.dataset.sort ?? c.textContent.trim().toLowerCase(); };
  heads.forEach((head, i) => {
    const button = document.createElement('button');
    button.type = 'button'; button.textContent = head.textContent; head.replaceChildren(button);
    button.addEventListener('click', () => {
      const down = head.getAttribute('aria-sort') === 'ascending';
      for (const h of heads) h.removeAttribute('aria-sort');
      head.setAttribute('aria-sort', down ? 'descending' : 'ascending');
      const rows = [...body.rows].map((row) => [value(row, i), row]);
      const numbers = rows.every(([v]) => v === '' || !Number.isNaN(Number(v)));
      // a plan without the value stays last, whichever way the column is sorted
      rows.sort(([a], [b]) => (a === '' || b === '' ? (a === '') - (b === '') : (numbers ? a - b : a.localeCompare(b)) * (down ? -1 : 1)));
      body.append(...rows.map(([, row]) => row));
    });
  });
}
for (const form of document.querySelectorAll('[data-calc="plans"]')) {
  const rows = [...form.nextElementSibling.querySelectorAll('tbody tr')], note = form.parentElement.querySelector('[data-calc-note]');
  const num = (name, max) => { const v = Number(form.elements[name].value); return Number.isFinite(v) && v > 0 ? Math.min(v, max) : 0; };
  const money = (v) => (v > 0 && v < 0.01 ? 'under a cent' : `$${v.toLocaleString('en-US', { minimumFractionDigits: Number.isInteger(Math.round(v * 100) / 100) ? 0 : 2, maximumFractionDigits: 2 })}`);
  const run = () => {
    const input = num('input', 1e8), cached = num('cached', 100) / 100, output = num('output', 1e7), times = num('times', 1e5), prompt = num('prompt', 1e7);
    for (const row of rows) {
      let { in: i, cached: c, out: o } = row.dataset;
      // past its line, a model charges the higher rate for the whole request
      const [over, ...higher] = (row.dataset.long || '').split(','), isLong = higher.length > 0 && prompt > Number(over);
      if (isLong) [i, c, o] = higher;
      const mark = row.querySelector('[data-is-long]');
      if (mark) mark.hidden = !isLong;
      const one = (input * (1 - cached) * i + input * cached * c + output * o) / 1e6;
      row.querySelector('[data-one]').textContent = money(one);
      row.querySelector('[data-all]').textContent = money(one * times);
      for (const cell of row.querySelectorAll('[data-plan]')) cell.textContent = one ? Math.floor(cell.dataset.plan / one).toLocaleString('en-US') : '-';
    }
    const n = (v) => v.toLocaleString('en-US');
    note.textContent = `shown for ${n(input)} tokens in, ${n(cached * 100)}% of them from cache, ${n(output)} out, longest prompt ${n(prompt)}, ${n(times)} times a month.`;
  };
  const jobs = [...form.querySelectorAll('[data-job]')], press = (on) => jobs.forEach((b) => b.setAttribute('aria-pressed', String(b === on)));
  for (const b of jobs) b.addEventListener('click', () => { const [i, c, o, p] = b.dataset.values.split(','); form.elements.input.value = i; form.elements.cached.value = c; form.elements.output.value = o; form.elements.prompt.value = p; press(b); run(); });
  form.addEventListener('input', () => { press(null); run(); });
  form.addEventListener('submit', (e) => e.preventDefault());
}
// the small tools. seo/plans/template.mjs does the same sums for the numbers they start with
{
  const count = (v) => v.toLocaleString('en-US', { maximumFractionDigits: 2 });
  const cash = (v) => { const x = Math.round(v * 100) / 100; return `$${x.toLocaleString('en-US', { minimumFractionDigits: Number.isInteger(x) ? 0 : 2, maximumFractionDigits: 2 })}`; };
  const small = (v) => (v > 0 && v < 0.01 ? 'under a cent' : cash(v));
  const put = (row, name, text) => { row.querySelector(`[data-${name}]`).textContent = text; };
  const tools = {
    fit(num, rows, form) {
      if (!num('used') || form.elements.days.value === '') { for (const row of rows) { put(row, 'week', '-'); put(row, 'end', '-'); } return 'enter your weekly usage and the days since your reset.'; }
      const has = Number(form.elements.now.value), days = Math.max(0.5, num('days')); let best = null;
      for (const row of rows) {
        const week = num('used') * has / row.dataset.x / days * 7, lasts = week <= 100;
        put(row, 'week', `${count(Math.round(week))}% of its week`); put(row, 'end', lasts ? 'lasts the week' : `runs out on day ${Math.max(1, Math.ceil(Math.round(70000 / week) / 100))}`);
        if (lasts) best ||= row;
      }
      return best ? `cheapest plan that lasts the week: ${best.dataset.name}, ${best.dataset.price} a month.` : 'no plan here lasts the week at this pace.';
    },
    hours(num, rows, form) {
      const plans = JSON.parse(form.dataset.plans), hours = num('hours'), read = num('input') * 1e6, cached = num('cached') / 100, out = num('output') * 1e3;
      for (const row of rows) {
        const one = (read * (1 - cached) * row.dataset.in + read * cached * row.dataset.cached + out * row.dataset.out) / 1e6, all = one * hours;
        const under = plans.filter(([, p]) => p < all).at(-1), over = plans.find(([, p]) => p >= all);
        put(row, 'one', small(one)); put(row, 'all', small(all));
        put(row, 'next', !all ? '-' : !under ? `less than ${over[0]}` : !over ? `more than ${under[0]}` : `more than ${under[0]}, less than ${over[0]}`);
      }
      return `shown for ${count(hours)} hours a month.`;
    },
    team(num, rows, form) {
      const [sm, sy, tm, ty, min, max, ey, emin] = form.dataset.team.split(',').map(Number), a = Math.floor(num('standard')), b = Math.floor(num('premium')), n = a + b;
      const no = n < min ? [`needs ${min} ${min === 1 ? 'seat' : 'seats'} or more`, '-'] : max && n > max ? [`over the ${max} seat limit`, '-'] : null;
      const m = a * sm + b * tm, y = a * sy + b * ty, e = Math.max(n, emin) * ey + n * (form.elements.use ? num('use') : 0) * 12;
      const bills = { monthly: no || [cash(m), cash(m * 12)], yearly: no || [cash(y / 12), cash(y)], enterprise: [`${cash(e / 12)}${n < emin ? ` (pays for ${emin} seats)` : ''}`, cash(e)] };
      for (const row of rows) { const [month, year] = bills[row.dataset.row]; put(row, 'month', month); put(row, 'year', year); }
      return `shown for ${count(a)} standard and ${count(b)} premium seats.`;
    },
    worth(num, rows) {
      const hour = num('hour'), mins = num('mins');
      for (const row of rows) {
        const price = Number(row.dataset.price), gain = hour * mins / 60 * 52 / 12 - price;
        put(row, 'need', hour > 0 ? count(Math.ceil(price * 12 / 52 / hour * 60)) : '-'); put(row, 'left', gain >= 0 ? `${cash(Math.round(gain))} a month` : `${cash(Math.round(-gain))} short`);
      }
      return `shown for ${cash(hour)} an hour and ${count(mins)} minutes saved a week.`;
    },
  };
  for (const form of document.querySelectorAll('[data-calc]')) {
    const work = tools[form.dataset.calc];
    if (!work) continue;
    const out = form.parentElement.querySelector('.plan-out'), rows = [...out.querySelectorAll('tbody tr')], note = out.nextElementSibling;
    const num = (name) => { const field = form.elements[name], v = Number(field.value); return Number.isFinite(v) && v > 0 ? Math.min(v, Number(field.max)) : 0; };
    form.addEventListener('input', () => { note.textContent = work(num, rows, form); });
    // the sums stop at a field's limits, so the field says the number they used
    form.addEventListener('change', ({ target: t }) => { if (t.type === 'number' && t.value !== '') t.value = Math.min(Math.max(Number(t.value), 0), Number(t.max)); });
    form.addEventListener('submit', (e) => e.preventDefault());
  }
}
