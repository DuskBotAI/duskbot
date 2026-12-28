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
  form.hidden = false;
}
