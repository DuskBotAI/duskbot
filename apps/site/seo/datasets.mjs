// tables other people can quote: one json file each in seo/data, shown as the table of one page ("dataset" on its record),
// offered as a csv beside it and described as a schema.org Dataset. the table, the csv and the description all come from
// the same rows, so they cannot disagree
import fs from 'node:fs';
import path from 'node:path';
import { seoDir } from './records.mjs';

export const loadDataset = (id) => JSON.parse(fs.readFileSync(path.join(seoDir, 'data', `${id}.json`), 'utf8'));

const COLUMNS = ['product', 'maker', 'runs_with_laptop_closed', 'plan', 'usd_per_month', 'ai', 'where_it_runs', 'basis', 'note', 'source', 'price_source', 'checked'];
const cell = (v) => { const s = v === null || v === undefined ? '' : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
export const datasetCsv = (d, siteUrl) => [COLUMNS, ...d.rows.map((r) => COLUMNS.map((c) => (String(r[c] ?? '').startsWith('/') ? siteUrl + r[c] : r[c])))].map((row) => row.map(cell).join(',')).join('\n') + '\n';

const price = (r) => (r.usd_per_month === null ? 'the server' : r.usd_per_month === 0 ? '$0' : `$${Number.isInteger(r.usd_per_month) ? r.usd_per_month : r.usd_per_month.toFixed(2)}`);

// puts the rows on the page's record: its table, and a source for every row that the page does not list yet
export function withDataset(r) {
  if (!r.dataset) return r;
  const d = loadDataset(r.dataset.id), sources = [...(r.sources || [])];
  const from = (row, kind) => {
    const url = row[kind];
    let at = sources.findIndex((s) => s.url === url);
    if (at < 0) at = sources.push({ label: row[`${kind}_label`], url, ...(url.startsWith('/') ? {} : { checked: row.checked }) }) - 1;
    return at + 1;
  };
  const rows = d.rows.map((row) => ({ label: row.product, src: [from(row, 'source'), ...(row.price_source ? [from(row, 'price_source')] : [])], cells: [row.runs_with_laptop_closed, price(row), `**${row.plan}.** ${row.note}`, row.ai] }));
  return { ...r, datasetFile: d.file, sources, table: { h: r.dataset.h, intro: r.dataset.intro, cols: ['product', 'laptop closed', 'a month', 'cheapest plan, and its catch', 'whose ai'], rows } };
}

const UNITS = { usd_per_month: 'US dollars a month' };
export const datasetLd = (d, { siteUrl, org }) => ({ '@context': 'https://schema.org', '@type': 'Dataset', '@id': `${siteUrl}${d.page}#data`, name: d.name, description: d.description, url: `${siteUrl}${d.page}`,
  creator: org, datePublished: d.created, dateModified: d.updated, isAccessibleForFree: true,
  variableMeasured: COLUMNS.filter((c) => !['source', 'price_source', 'checked', 'note'].includes(c)).map((c) => ({ '@type': 'PropertyValue', name: c, ...(UNITS[c] ? { unitText: UNITS[c] } : {}) })),
  distribution: [{ '@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: `${siteUrl}${d.file}` }] });
