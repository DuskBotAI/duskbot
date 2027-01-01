// does an address answer? one request without any key: an mcp ping, or a plain get for the old sse kind. it opens no session and
// calls no tool. addresses come from strangers, so nothing inside our own network is ever asked: the name is looked up here,
// every number it gives has to be a public one, and the request goes to that number
import dns from 'node:dns';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';

const blocked = new net.BlockList();
for (const [a, n] of [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.88.99.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4]]) blocked.addSubnet(a, n, 'ipv4');
// for ipv6 the list is the other way round: only global addresses, and none that carry an ipv4 one inside
const global6 = new net.BlockList(); global6.addSubnet('2000::', 3, 'ipv6');
const carried = new net.BlockList(); for (const [a, n] of [['2001::', 23], ['2001:db8::', 32], ['2002::', 16], ['3fff::', 20]]) carried.addSubnet(a, n, 'ipv6');
export const isPublic = (ip) => (net.isIPv4(ip) ? !blocked.check(ip, 'ipv4') : net.isIPv6(ip) ? global6.check(ip, 'ipv6') && !carried.check(ip, 'ipv6') : false);
const lookup = (host, opts, done) => dns.lookup(host, { all: true }, (err, list) => {
  if (err) return done(err);
  if (!list.length || list.some((x) => !isPublic(x.address))) return done(Object.assign(new Error('not a public address'), { code: 'EPRIVATE' }));
  if (opts?.all) return done(null, list); done(null, list[0].address, list[0].family);
});
// null, or why we will not ask this address
export function refuse(url) {
  let u; try { u = new URL(url); } catch { return 'not an address'; }
  if (!/^https?:$/.test(u.protocol)) return 'not a web address';
  if (/[{}<>]|%7B|%7D/i.test(url)) return 'has a part to fill in';
  if (u.username || u.password) return 'carries a sign-in';
  const host = u.hostname.replace(/^\[|\]$/g, ''); if (net.isIP(host) && !isPublic(host)) return 'not public';
  if (/(^|\.)(localhost|local|internal|test|example|invalid)$/i.test(host) || !host.includes('.') && !net.isIP(host)) return 'not public';
  if (u.port && !['80', '443', '8080', '8443', '3000', '8000'].includes(u.port)) return 'unusual port';
  return null;
}

const AGENT = 'dusk.bot mcp directory (+https://dusk.bot/mcp/servers)', PING = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'ping' });
export function ask(url, { method = 'POST', timeout = 15_000, most = 8192 } = {}) {
  return new Promise((resolve) => {
    let over = false, req; const t0 = Date.now(), end = (r) => { if (over) return; over = true; clearTimeout(timer); resolve({ ...r, ms: Date.now() - t0 }); req?.destroy(); };
    const timer = setTimeout(() => end({ error: 'ETIMEDOUT' }), timeout);
    try {
      const u = new URL(url), post = method === 'POST';
      req = (u.protocol === 'https:' ? https : http).request(u, { method, lookup, agent: false, headers: { 'user-agent': AGENT, accept: 'application/json, text/event-stream', ...(post && { 'content-type': 'application/json', 'content-length': Buffer.byteLength(PING) }) } }, (res) => {
        const h = res.headers, base = { status: res.statusCode, type: String(h['content-type'] || '').split(';')[0].slice(0, 60), auth: String(h['www-authenticate'] || '').slice(0, 300), to: h.location && String(h.location).slice(0, 500) }; let body = '';
        if (/event-stream/.test(base.type)) return end(base);
        res.setEncoding('utf8'); res.on('data', (c) => { body += c; if (body.length > most) end({ ...base, body: body.slice(0, most) }); }); res.on('end', () => end({ ...base, body })); res.on('error', () => end({ ...base, body }));
      });
      req.on('error', (e) => end({ error: e.code || String(e.message).slice(0, 60) })); if (post) req.write(PING); req.end();
    } catch (e) { end({ error: String(e.message).slice(0, 60) }); }
  });
}

// what an answer means. up: something that speaks mcp, or asks for a sign-in, is there. no: nothing there, or something else.
// unsure: it exists but would not say
export function read(r, kind) {
  if (r.error) return { is: 'no', why: { ENOTFOUND: 'name', EAI_AGAIN: 'name', ETIMEDOUT: 'slow', ECONNREFUSED: 'refused', ECONNRESET: 'cut', EPRIVATE: 'private' }[r.error] || (/CERT|SSL|TLS|SELF_SIGNED|ALTNAME/i.test(r.error) ? 'certificate' : 'network') };
  const s = r.status, body = r.body || '', rpc = /"jsonrpc"\s*:\s*"2\.0"/.test(body), sign = s === 401 || (s === 403 && (Boolean(r.auth) || rpc)), how = sign ? (/resource_metadata|oauth/i.test(r.auth) ? 'oauth' : 'key') : null;
  if (sign) return { is: 'up', wants: how };
  if (rpc) return { is: 'up', wants: /unauthor|api.?key|authenticat|access token|bearer/i.test(body) ? 'key' : 'open' };
  if (r.type === 'text/event-stream' && s < 300) return { is: 'up', wants: 'open' };
  if (s === 402) return { is: 'up', wants: 'pay' };
  if ([400, 405, 406, 415, 422, 426, 202, 204].includes(s) && !/text\/html/.test(r.type)) return { is: 'up', wants: null };
  if (s === 405 && kind !== 'sse') return { is: 'unsure', why: 'other' };
  if (s === 429) return { is: 'unsure', why: 'busy' };
  if (s === 403) return { is: 'unsure', why: 'blocked' };
  if (s === 404 || s === 410) return { is: 'no', why: 'gone' };
  if (s >= 500) return { is: 'no', why: 'broken' };
  if (s >= 300 && s < 400) return { is: 'unsure', why: 'moved' };
  return { is: 'unsure', why: 'other' };
}

export async function probe(url, kind = 'streamable-http') {
  const no = refuse(url); if (no) return { is: 'skip', why: no };
  let at = url, out = null, r = null;
  for (let hop = 0; hop < 3; hop++) {
    r = await ask(at, { method: kind === 'sse' ? 'GET' : 'POST' }); out = read(r, kind);
    // some speak only when asked the other way
    if (kind !== 'sse' && out.is !== 'up' && [404, 405].includes(r.status)) { const g = await ask(at, { method: 'GET' }), x = read(g, 'sse'); if (x.is === 'up' && (g.type === 'text/event-stream' || x.wants)) { r = g; out = x; } }
    if (!(r.status >= 300 && r.status < 400 && r.to)) break;
    let next; try { next = new URL(r.to, at).href; } catch { break; } if (refuse(next) || (at.startsWith('https:') && !next.startsWith('https:'))) break; at = next;
  }
  return { ...out, s: r.status || 0, ms: r.ms, ...(at !== url && out.is === 'up' && { at }) };
}
