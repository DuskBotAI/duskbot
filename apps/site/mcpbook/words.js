// what we say about one server, worked out from its record. everything here is a fact we can point at; what a maker says about
// himself is only ever shown as his words
import { date, ago, list, plural, count, size } from './format.js';
import { usable, headersOf, remoteSetup, localSetup, local } from './setup.js';
import { rootOf } from './rules.js';

const KIND = { npm: 'npx', pypi: 'uvx', oci: 'docker', nuget: 'dnx', cargo: 'cargo', mcpb: 'a file' };
export const hostOf = (url) => { try { return new URL(url).host.replace(/[{}]|%7B|%7D/gi, '') || url; } catch { return url; } };

// the way in over the internet and the way to run it here, the best of each, with the lines to paste
export function ways(r) {
  const name = local(r.s), nets = (r.net || []).filter((x) => usable(x.url)).map((x) => ({ x, v: (x.p?.is === 'up' ? 8 : x.p?.why === 'has a part to fill in' ? 4 : 0) + (x.type === 'http' ? 2 : 0) + (x.url.startsWith('https') ? 1 : 0) })).filter((o) => o.v >= 4).sort((a, b) => b.v - a.v);
  let net = null; for (const { x } of nets) { const wants = needOf(x), setup = remoteSetup(x, name, wants); if (setup) { net = { ...x, wants, setup, heads: headersOf({ ...x, name }, wants) }; break; } }
  let pkg = null; for (const x of r.pkg || []) { if (x.x?.gone || x.x?.nobin || (x.over && x.over !== 'stdio')) continue; const setup = localSetup(x, name); if (setup) { pkg = { ...x, setup, need: (x.env || []).filter((e) => e.isRequired) }; break; } }
  return { net, pkg, name };
}
// oauth, key, pay, open or null when it did not say
export function needOf(x) { if ((x.headers || []).some((h) => h.isRequired && h.isSecret !== undefined && h.value === undefined) || (x.headers || []).some((h) => h.isRequired && /\{/.test(h.value || ''))) return x.p?.wants === 'oauth' ? 'key' : 'key'; return x.p?.wants || null; }
export const isUp = (r) => (r.net || []).some((x) => x.p?.is === 'up') || (r.pkg || []).some((x) => x.x && !x.x.gone && !x.x.nobin);

export function headline(r, w) {
  if (r.old) return 'its maker retired it.';
  if (!w.net && !w.pkg) return isUp(r) ? 'it is there, setup by hand.' : 'not answering.';
  if (w.net && w.net.p?.is !== 'up' && w.net.p?.why !== 'has a part to fill in' && !w.pkg) return 'not answering.';
  if (w.net && w.pkg) return 'online, or on your own computer.';
  if (w.net) return w.net.p?.why === 'has a part to fill in' ? 'its address has a gap for you.' : { oauth: 'sign in, no key to paste.', key: 'bring a key.', pay: 'calls cost money.', open: 'answers without a key.' }[w.net.wants] || 'the address answers.';
  const s = w.pkg.need.filter((e) => e.isSecret).length, n = w.pkg.need.length; return n === 0 ? 'runs on your computer.' : `runs on your computer, wants ${s === n ? plural(n, 'key') : plural(n, 'setting')}.`;
}

const RUNTIME = { npm: (p) => `node.js${p.x?.node ? ` ${p.x.node.replace(/\s*\|\|.*$/, '').replace(/^[\^~]|>=\s*/g, '').replace(/^v/, '').replace(/\.0\.0$|\.0$/, '')} or newer` : ''}`, pypi: (p) => { const v = /(?:>=|~=|==)\s*(3\.\d+)/.exec(p.x?.python || '')?.[1]; return `uv${v ? `, which fetches python ${v} or newer for you` : ''}`; }, oci: () => 'docker, running', nuget: () => 'the .net 10 sdk', cargo: () => 'rust', mcpb: () => 'claude desktop' };
export const runtime = (p) => (p.x?.node && !/^\s*(?:>=|\^|~)?\s*v?\d+(?:\.\d+)*(?:\.x)?\s*(?:\|\|.*)?$/.test(p.x.node) ? 'node.js' : RUNTIME[p.type]?.(p) || p.type);
export const MADE = { npm: ['npm', (id) => `https://www.npmjs.com/package/${id}`], pypi: ['pypi', (id) => `https://pypi.org/project/${id}/`], nuget: ['nuget', (id) => `https://www.nuget.org/packages/${id}`], cargo: ['crates.io', (id) => `https://crates.io/crates/${id}`], oci: ['a container registry', (id) => (/^(?:docker\.io\/)?[\w-]+\/[\w.-]+(?::[\w.-]+)?$/.test(id) ? `https://hub.docker.com/r/${id.replace(/^docker\.io\//, '').replace(/:.*$/, '')}` : null)], mcpb: ['a file to download', (id) => id] };
export const licence = (l) => (!l || l === 'NOASSERTION' || /^see licen[cs]e/i.test(l) ? null : l.replace(/^LicenseRef-/, ''));

const BROAD = {
  wallet: (n) => [`it asks for the private key of a wallet (${n})`, 'whoever holds that key can spend everything in the wallet. if you try it, make a new wallet with a small amount in it.'],
  cloud: (n) => [`it asks for a cloud account key (${n})`, 'make one that can only do what you need here, never the key of the main account.'],
  database: (n) => [`it wants to log in to a database (${n})`, 'give it a user that can only read, unless you want your ai to change rows.'],
  admin: (n) => [`it asks for an admin key (${n})`, 'an admin key opens everything. see if a smaller one does the job.'],
  password: (n) => [`it asks for a password (${n})`, 'a password opens the whole account and cannot be limited. use an app password if the service has them.'],
  github: (n) => [`it asks for a github token (${n})`, 'make a fine-grained one for the repositories it needs, with an end date.'],
};
// what is worth knowing before you add it. bad first, then careful, then good
export function notes(r, w, today) {
  const out = [], say = (tone, t, d = '') => out.push({ tone, t, d }), days = (d) => (Date.parse(today) - Date.parse(d)) / 864e5, g = r.r, by = r.m.name, pk = w.pkg?.x, codeLicence = licence(g?.licence), pkLicence = licence(pk?.licence);
  if (r.old) say('bad', 'its maker says it is retired', r.why ? `the reason given: "${r.why}"` : 'it may still work, but expect no fixes.');
  if (g?.gone) say('bad', 'the repository it names is not there', `github shows nothing at ${g.at}. it was deleted or it is private, so nobody outside can read the code.`);
  if (g?.archived) say('bad', 'the repository is archived', `its maker closed it for changes${g.commit ? `. the last commit was on ${date(g.commit)}` : ''}. it may run for years, but nobody will fix it.`);
  if (pk?.dead) say('bad', `${MADE[w.pkg.type][0]} marks the package as withdrawn`, `the note says: "${pk.dead}"`);
  for (const b of r.broad || []) { const [t, d] = BROAD[b.id](b.name); say('care', b.need ? t : t.replace(/^it asks for/, 'it can take').replace(/^it wants to log/, 'it can log'), d); }
  if (w.net?.wants === 'pay' || /\b(x402|pay[- ]per[- ](?:call|use|query)|per call|\$0?\.\d+)\b/i.test(r.d)) say('care', 'calls can cost money', 'its maker charges for some calls or for all of them. look up the price first, an agent can call many times in a minute.');
  if (w.net?.url.startsWith('http:')) say('care', 'the address is plain http', 'what you send, a key included, can be read on the way.');
  if (pk?.script) say('care', 'it runs a script while it installs', 'npm lists an install script in this package. that is normal for some, but it is code that runs before you have started anything.');
  if (g?.made && !g.licence) say('care', 'no licence in the repository', `${pkLicence ? `the package says ${pkLicence}, the repository says nothing.` : 'you can read the code, but the maker has not said that you may use or change it.'}`);
  else if (g?.licence === 'NOASSERTION' && !pkLicence) say('care', 'a licence github does not know', 'open the licence file before you use it at work.');
  if (!g && w.net) say('care', 'the code is not public', `you cannot see what ${hostOf(w.net.url)} does with what your ai sends it.`);
  if (g?.fork) say('care', 'the repository is a copy of another one', 'github marks it as a fork. see if the original has the same server and more people looking after it.');
  if (g?.other) say('care', `the repository it names belongs to ${g.at.split('/')[0]}`, `${by} put it in the registry, and we could not tie the two together. its stars and licence may say nothing about this server.`);
  if (r.m.kind === 'domain' && w.net && rootOf(hostOf(w.net.url)) !== by) say('care', 'the address is on another domain', `the maker is ${by}, your requests go to ${hostOf(w.net.url)}.`);
  if (r.last && days(r.last) > 365) say('care', `nothing new since ${date(r.last)}`, 'the services behind it may have changed since then.');
  if (r.pub && days(r.pub) < 30 && (g?.stars || 0) < 50) say('care', 'it is new', `in the registry since ${date(r.pub)}, so few people have used it for long.`);
  if (r.m.kind === 'domain') say('good', `the maker controls ${by}`, 'the registry checked that before it let the entry in.'); else say('good', `published by ${by} on github`, 'the registry checked that sign-in. it says who, not how good.');
  if (w.net?.wants === 'oauth') say('good', 'you sign in at the service itself', 'no key sits in a file, and you can take the access back there.');
  if (codeLicence || (g?.licence === 'NOASSERTION' && pkLicence)) say('good', `the code is public, under ${codeLicence || pkLicence}`, g.stars >= 5 && !g.other ? `${plural(g.stars, 'star')} on github.` : '');
  if (pk?.proof) say('good', 'the package shows where it was built', 'npm links it to the public build that made it.');
  if (r.last && days(r.last) < 60) say('good', `looked after`, `the last sign of work was ${ago(r.last, today)}.`);
  if (w.pkg && !w.pkg.need.some((e) => e.isSecret) && !(w.pkg.env || []).some((e) => e.isSecret) && !r.broad) say('good', 'it asks for no key', w.net ? 'when you run it on your own computer.' : '');
  return out;
}

const HEARD = { 200: 'fine', 202: 'fine', 400: 'it is there but wants a proper start first, which your app does', 401: 'it is there and wants you to sign in or send a key', 403: 'it is there and wants a key', 402: 'it is there and wants to be paid', 405: 'it is there, but only talks after a proper start', 406: 'it is there, but only talks after a proper start', 415: 'it is there' };
// what to try when it does not connect, only what fits this server
export function trouble(r, w) {
  const out = [], n = w.name;
  if (w.net && w.net.url === w.net.url.replace(/[{}]/g, '')) { const s = w.net.p?.s; out.push({ t: 'see if the address answers', d: `${s && HEARD[s] ? `we got ${s} on ${date(w.net.p.day, false)}: ${HEARD[s]}. ` : ''}000 or a number from 500 up means it is down, and the fault is not in your settings.`, code: `curl -sS -o /dev/null -w "%{http_code}\\n" ${w.net.type === 'sse' ? `-m 5 -H "accept: text/event-stream" "${w.net.url}"` : `-H "content-type: application/json" -H "accept: application/json, text/event-stream" -d '{"jsonrpc":"2.0","id":1,"method":"ping"}' "${w.net.url}"`}` }); }
  if (w.net?.wants === 'oauth') out.push({ t: 'it connects but has no tools', d: `the sign-in is not finished. in claude code type \`/mcp\` and pick \`${n}\`. in codex run \`codex mcp login ${n}\`.` });
  if (w.net?.wants === 'key') out.push({ t: 'it answers 401 or 403', d: `the key is missing, wrong or old. ${w.net.heads[0] ? `it belongs in the \`${w.net.heads[0].name}\` header${w.net.heads[0].before ? `, after the word ${w.net.heads[0].before.trim()}` : ''}.` : 'the registry entry does not say how to send it, so look at the maker\'s page.'}` });
  if (w.net?.wants === 'open' || (w.net && !w.net.wants)) out.push({ t: 'it connects, but a tool says you are not allowed', d: 'the address answered our question without a key. single tools can still ask for an account. the maker\'s page says which.' });
  if (w.pkg && w.pkg.type !== 'mcpb') {
    const c = { npm: `npx -y ${w.pkg.id}`, pypi: `uvx ${w.pkg.id}` }[w.pkg.type];
    out.push({ t: 'it stops right after it starts', d: `run it once by hand and read what it says. you need ${runtime(w.pkg)}.${w.pkg.need.length ? ` without ${list(w.pkg.need.slice(0, 3).map((e) => `\`${e.name}\``))} it may refuse to start.` : ' a server that is fine prints little and waits.'}`, ...(c && !w.pkg.bin && !w.pkg.run && { code: c }) });
    if (w.pkg.type === 'npm') out.push({ t: 'an old version keeps starting', d: `npx keeps what it has fetched. put \`@latest\` behind the package name once${w.pkg.x?.latest ? `. today that is ${w.pkg.x.latest}` : ''}.` });
    if (w.pkg.type === 'oci') out.push({ t: 'docker cannot reach your files', d: 'a container only sees the folders you hand it with `-v`. a server that only uses the internet needs none.' });
  }
  return out.slice(0, 4);
}
export { KIND };
