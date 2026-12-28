// words and dates the way the pages say them
export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]).replace(/[\u2014\u2013]/g, '-');
export const count = (n) => Math.round(n).toLocaleString('en-US');
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
export const date = (d, year = true) => { if (!d) return ''; const [y, m, x] = d.split('-').map(Number); return `${x} ${MONTHS[m - 1]}${year ? ` ${y}` : ''}`; };
// search results and tabs write months with a capital, the pages do not
export const caps = (t) => t.replace(/(\d )(january|february|march|april|may|june|july|august|september|october|november|december)\b/g, (_, a, b) => a + b[0].toUpperCase() + b.slice(1));
export const list = (a, last = 'and') => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} ${last} ${a.at(-1)}`);
export const plural = (n, one, many = `${one}s`) => `${count(n)} ${n === 1 ? one : many}`;
export const short = (n) => (n >= 1e6 ? `${+(n / 1e6).toFixed(1)}m` : n >= 1e4 ? `${Math.round(n / 1e3)}k` : n >= 1e3 ? `${+(n / 1e3).toFixed(1)}k` : String(n));
export const size = (b) => (b >= 1e6 ? `${+(b / 1e6).toFixed(1)} mb` : `${Math.max(1, Math.round(b / 1e3))} kb`);
// how long ago, only as exact as it can be
export function ago(d, today) { const n = Math.round((Date.parse(today) - Date.parse(d)) / 864e5); if (n <= 0) return 'today'; if (n === 1) return 'yesterday'; if (n < 45) return `${n} days ago`; if (n < 540) return `${Math.round(n / 30.4)} months ago`; return `${Math.round(n / 365.25)} years ago`; }
// a text that ends where a sentence or a word ends
export const cut = (s, max) => { if (s.length <= max) return s; const c = s.slice(0, max), stop = Math.max(c.lastIndexOf('. '), c.lastIndexOf('; ')); return stop > max * 0.55 ? c.slice(0, stop + 1).replace(/;$/, '.') : `${c.replace(/[ ,;:-]+[^ ]*$/, '')} ...`; };
// a code word inside our own sentences is written in `these`, and strong words in **these**
export const mark = (t) => esc(t).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
