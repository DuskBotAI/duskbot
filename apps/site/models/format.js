// numbers and dates the way the pages say them
export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]).replace(/[\u2014\u2013]/g, '-');
const trim = (s) => s.replace(/(\.\d\d)(\d*?)0+$/, '$1$2');
export function usd(v) {
  if (v === null || v === undefined) return '-';
  if (v === 0) return '$0';
  if (v >= 1000) return `$${Math.round(v).toLocaleString('en-US')}`;
  if (v >= 100) return `$${Number.isInteger(v) ? v : v.toFixed(2)}`;
  if (Number.isInteger(v)) return `$${v}`;
  if (v >= 0.1) return `$${trim(v.toFixed(4))}`;
  const digits = Math.min(8, 2 - Math.floor(Math.log10(v)));
  return `$${trim(v.toFixed(Math.max(2, digits)))}`;
}
export const count = (n) => Math.round(n).toLocaleString('en-US');
export const tokens = (n) => (n >= 1e6 ? `${+(n / 1e6).toFixed(2)} million` : count(n));
export const short = (n) => (!n ? '-' : n >= 1e6 ? `${+(n / 1e6).toFixed(2)}m` : n >= 1000 ? `${Math.round(n / 1000)}k` : String(n));
// openai's rule of thumb: a token is about three quarters of an english word
export const words = (n) => { const w = n * 0.75; return count(w >= 1e5 ? Math.round(w / 1e4) * 1e4 : w >= 1e4 ? Math.round(w / 1e3) * 1e3 : Math.round(w / 100) * 100); };
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
export const date = (d, year = true) => { if (!d) return ''; const [y, m, x] = d.split('-').map(Number); return `${x} ${MONTHS[m - 1]}${year ? ` ${y}` : ''}`; };
export const monthName = (k) => { const [y, m] = k.split('-').map(Number); return `${MONTHS[m - 1]} ${y}`; };
export const list = (a, last = 'and') => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} ${last} ${a.at(-1)}`);
export const low = (m) => (typeof m === 'string' ? m : m.name).toLowerCase();
export const plural = (n, one, many = `${one}s`) => `${count(n)} ${n === 1 ? one : many}`;
// how two prices compare, said the way a person would
export function apart(a, b) {
  const r = a / b;
  if (Math.abs(r - 1) < 0.02) return 'costs the same as';
  if (r >= 1.95) return `costs ${r >= 9.5 ? Math.round(r) : +r.toFixed(1)} times as much as`;
  if (r > 1) return `costs ${Math.round((r - 1) * 100)}% more than`;
  return `costs ${Math.round((1 - r) * 100)}% less than`;
}
