// what to paste into each app, worked out from a server's own entry in the registry. checked against each app's docs on 29
// december 2026 (the addresses are in DOCS). everything in an entry is written by strangers and ends up in a terminal or a
// settings file, so a name, a package or an address with a character that means something to a shell is not used at all
export const DOCS = { code: 'https://code.claude.com/docs/en/mcp', claude: 'https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp', desk: 'https://modelcontextprotocol.io/docs/develop/connect-local-servers', codex: 'https://learn.chatgpt.com/docs/extend/mcp', cursor: 'https://cursor.com/docs/mcp', vscode: 'https://code.visualstudio.com/docs/agents/reference/mcp-configuration', dusk: '/docs/files-and-apps' };
export const CLIENTS = [['code', 'claude code'], ['claude', 'claude desktop'], ['codex', 'codex'], ['cursor', 'cursor'], ['vscode', 'vs code'], ['dusk', 'dusk bot']];
const ID = { npm: /^(?:@[a-z0-9~-][\w.~-]*\/)?[a-z0-9~-][\w.~-]*$/i, pypi: /^[a-z0-9][\w.-]*$/i, nuget: /^[a-z0-9][\w.-]*$/i, cargo: /^[a-z0-9][\w-]*$/i, oci: /^[a-z0-9][\w./:@-]*$/i, mcpb: /^https:\/\/[\w./:%@+~=&?-]+$/i };
const SAFE_URL = /^https?:\/\/[\w.:-]+(?:\/[\w./:%@+~=,-]*)?(?:\?[\w./:%@+~=&,-]*)?$/i, ENV = /^[A-Za-z_]\w{0,80}$/, HEADER = /^[A-Za-z0-9][\w-]{0,60}$/, PLAIN = /^[\w./:%@+~=,-]+$/;
// names the apps keep for themselves
const TAKEN = new Set(['dusk', 'computer', 'agents', 'composio', 'data', 'browser', 'phone', 'dweb', 'workspace', 'claude-in-chrome', 'computer-use', 'claude-preview', 'claude-browser', 'mcp', 'server']);
const shout = (s) => String(s).replace(/([a-z])([A-Z])/g, '$1_$2').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_+|_+$/g, '').toUpperCase().slice(0, 48) || 'VALUE';
const your = (s) => `YOUR_${shout(s).replace(/^YOUR_/, '')}`;
// "{api_key}" and "<api key>" in a value become something a reader sees he has to fill in
const fill = (v) => String(v).replace(/\$?\{(?:env:|input:)?([\w. -]{1,60})\}|<([\w. -]{1,60})>/g, (_, a, b) => your(a || b));
export const local = (slug) => { let n = slug.replace(/[^a-z0-9-]+/g, '-').replace(/^-+/, ''); if (n.length > 32) n = n.slice(0, 32).replace(n[32] === '-' ? /-+$/ : /-[^-]*$/, ''); if (!/^[a-z]/.test(n)) n = `mcp-${n}`.slice(0, 32).replace(/-+$/, ''); return TAKEN.has(n) ? `${n}-server` : n; };
const quote = (w) => (PLAIN.test(w) ? w : `'${w}'`);

// the command a package is started with: { command, args, env: [[name, value]] }, or null when it cannot be written safely
export function commandOf(p) {
  if (!ID[p.type]?.test(p.id) || p.type === 'mcpb' || p.type === 'cargo') return null;
  const words = (list) => { const out = []; for (const a of list || []) { const v = a.value ?? a.default, need = a.isRequired || a.value !== undefined; if (!need) continue; if (a.type === 'named') { out.push(a.name); if (v !== undefined ? v !== '' : !a.flag) out.push(fill(v ?? your(a.name))); } else out.push(fill(v ?? your(a.valueHint || a.name || 'value'))); } return out; };
  const own = words(p.args), run = words(p.run), env = (p.env || []).filter((e) => e.isRequired).map((e) => [e.name, e.value !== undefined ? fill(e.value) : e.default !== undefined && !e.isSecret ? fill(e.default) : your(e.name)]);
  if (env.some(([k, v]) => !ENV.test(k) || /['"\\`$\r\n]/.test(v)) || [...own, ...run].some((w) => !w || w.length > 300 || /['"\\`$\r\n]/.test(w))) return null;
  // an entry that names the package with a flag also names what to start in it
  const flagged = run.some((w) => (p.type === 'npm' ? /^(?:-p|--package)(?:=|$)/ : /^--from(?:=|$)/).test(w)), rest = run.filter((w) => !['-y', '--yes', '-i', '--rm', 'run'].includes(w) && (flagged || w !== p.id)), last = flagged ? [] : [p.id];
  if (p.hint && !{ npm: ['npx', 'bunx'], pypi: ['uvx'], nuget: ['dnx'], oci: ['docker'] }[p.type]?.includes(p.hint)) return null;
  if (p.type === 'npm') return { command: 'npx', args: ['-y', ...(p.bin && !rest.length ? ['--package', p.id, p.bin] : [...rest, ...last]), ...own], env };
  if (p.type === 'pypi') return { command: 'uvx', args: [...rest, ...last, ...own], env };
  if (p.type === 'nuget') return { command: 'dnx', args: [...rest, p.id, '--yes', ...(own.length ? ['--', ...own] : [])], env };
  return { command: 'docker', args: ['run', '-i', '--rm', ...env.flatMap(([k]) => ['-e', k]), ...rest, p.id, ...own], env };
}
// what goes with a remote address: the headers that have to be there, each with its text around the secret
export function headersOf(r, wants) {
  const list = (r.headers || []).filter((h) => HEADER.test(h.name || '')), need = list.filter((h) => h.isRequired), use = need.length ? need : wants === 'key' ? list.slice(0, 1) : [];
  return use.map((h) => {
    const raw = h.value ?? '', m = /^([\w-]+ )?\$?\{(?:env:|input:)?([\w. -]{1,60})\}$/.exec(raw) || (h.value === undefined || !PLAIN.test(raw.replace(/ /g, '')) ? [null, /^authorization$/i.test(h.name) ? 'Bearer ' : '', null] : null);
    if (!m) return { name: h.name, fixed: raw };
    const env = ((what) => (what.startsWith(shout(r.name)) ? what : (m[2] && !/^(?:TOKEN|KEY|API_?KEY|VALUE|SECRET|ACCESS_?TOKEN)$/.test(what) ? what : shout(`${r.name}_${what}`))))(shout(m[2] || (/authorization/i.test(h.name) ? 'token' : h.name.replace(/^x-/i, '')))).replace(/^(\d)/, 'KEY_$1'); return { name: h.name, before: m[1] || '', env };
  });
}
export const usable = (url) => SAFE_URL.test(fill(url).replace(/^(https?:\/\/)YOUR_([A-Z_0-9]+)\./, '$1your-$2.')) && !/@/.test(url.split('/')[2] || '');
export const address = (url) => fill(url);

const json = (v) => JSON.stringify(v, null, 2), text = (t) => ({ text: t }), code = (c, label) => ({ code: c, label });

// a server on the internet. r: { url, type, headers, name }
export function remoteSetup(r, name, wants) {
  const url = address(r.url), heads = headersOf({ ...r, name }, wants), sse = r.type === 'sse', oauth = wants === 'oauth' && !heads.length, plain = heads.every((h) => !h.fixed || PLAIN.test(h.fixed.replace(/ /g, '')));
  if (!plain) return null;
  const open = url !== r.url, put = (h, f) => (h.fixed !== undefined ? h.fixed : `${h.before}${f(h.env)}`), secret = heads.filter((h) => h.env);
  const add = `claude mcp add --transport ${sse ? 'sse' : 'http'} ${name} ${/[?&]/.test(url) ? `"${url}"` : url}${heads.map((h) => ` --header "${h.name}: ${put(h, your)}"`).join('')}`;
  const headers = (f) => (heads.length ? { headers: Object.fromEntries(heads.map((h) => [h.name, put(h, f)])) } : {}), swap = open || secret.length ? [text(`replace ${open && secret.length ? 'every YOUR_ word' : open ? 'the YOUR_ part of the address' : 'the YOUR_ word'} with your own.`)] : [];
  const keep = secret.length ? [text(`put the key in a variable called \`${secret[0].env}\`${secret.length > 1 ? ` (and ${secret.slice(1).map((h) => `\`${h.env}\``).join(', ')})` : ''} before you open the app, so it is not in the file.`)] : [];
  const sign = [text('sign in when the browser opens.')], bearer = heads.length === 1 && heads[0].env && heads[0].before === 'Bearer ' && /^authorization$/i.test(heads[0].name);
  const u = (() => { try { return new URL(url); } catch { return null; } })(), cloud = u?.protocol === 'https:' && !u.port;
  return {
    code: [code(add, 'in a terminal'), ...swap, ...(oauth ? [text(`then open claude code, type \`/mcp\`, pick \`${name}\` and sign in.`)] : [text(`\`claude mcp get ${name}\` says if it connected.`)])],
    claude: cloud ? [text('open the connectors page in claude, press **+ add**, then **add custom connector**, and paste the address. it then works on the web and on your phone too.'), code(url, 'the address'), ...(heads.length ? [text(`under sign-in method pick **api key** and send it as **${heads[0].name}${heads[0].before ? `: ${heads[0].before.trim()}` : ''}**.${heads.length > 1 ? ' add the others under other options, **add extra header**.' : ''}`)] : oauth ? [text('leave the sign-in method on **oauth**, then press connect.')] : []), ...(open ? swap : []), text('the free plan has room for one custom connector.')] : { skip: `claude reaches remote servers from anthropic's cloud and only over https on the usual port. this address is ${u?.protocol === 'http:' ? 'plain http' : 'on another port'}, so it does not fit.` },
    codex: sse ? { skip: 'codex speaks streamable http, and this server only offers the older sse kind.' } : heads.length && !bearer ? [code(`[mcp_servers.${name}]\nurl = ${JSON.stringify(url)}${secret.filter((h) => !h.before).length ? `\nenv_http_headers = { ${secret.filter((h) => !h.before).map((h) => `${JSON.stringify(h.name)} = ${JSON.stringify(h.env)}`).join(', ')} }` : ''}${heads.some((h) => h.fixed !== undefined || h.before) ? `\nhttp_headers = { ${heads.filter((h) => h.fixed !== undefined || h.before).map((h) => `${JSON.stringify(h.name)} = ${JSON.stringify(put(h, your))}`).join(', ')} }` : ''}`, 'in ~/.codex/config.toml'), ...keep] : [code(`codex mcp add ${name} --url ${/[?&]/.test(url) ? `"${url}"` : url}${bearer ? ` --bearer-token-env-var ${heads[0].env}` : ''}`, 'in a terminal'), ...(bearer ? keep : open ? swap : []), ...(oauth ? [text(`to sign in: \`codex mcp login ${name}\`.`)] : [])],
    cursor: [code(json({ mcpServers: { [name]: { url, ...headers((e) => `\${env:${e}}`) } } }), 'in ~/.cursor/mcp.json, or .cursor/mcp.json in one project'), ...keep, ...(open ? swap : []), ...(oauth ? sign : [])],
    vscode: [code(json({ mcpServers: { [name]: { type: sse ? 'sse' : 'http', url, ...headers((e) => `\${${e}}`), tools: ['*'] } } }), 'in .mcp.json at the top of your project, or ~/.copilot/mcp-config.json for all of them'), ...keep, ...(open ? swap : []), ...(oauth ? [text('press authenticate next to the server when it asks.')] : [])],
    dusk: [text('open **plugins**, **MCP servers**, **add server** and paste this. bots can use it once its test passes.'), code(heads.length || open || sse ? add : url, heads.length || open || sse ? 'paste the whole line' : 'the address'), ...(secret.length || open ? [text('it asks for each YOUR_ word in a field of its own.')] : oauth ? [text('press **sign in** when it asks.')] : [])],
  };
}

// a server on the reader's own computer. p: { type, id, args, run, env, bin }
export function localSetup(p, name) {
  if (p.type === 'mcpb') return ID.mcpb.test(p.id) ? { claude: [text('download the file and open it. claude desktop shows what it does and asks before it installs.'), code(p.id, 'the .mcpb file')], ...Object.fromEntries(['code', 'codex', 'cursor', 'vscode', 'dusk'].map((k) => [k, { skip: 'this one comes as an .mcpb file, which is made for claude desktop. look in its repository for a command to run it with.' }])) } : null;
  if (p.type === 'cargo') { if (!ID.cargo.test(p.id)) return null; const c = p.id, first = code(`cargo install ${c}`, 'build it once, with rust installed'), rest = shapes({ command: c, args: [], env: (p.env || []).filter((e) => e.isRequired && ENV.test(e.name)).map((e) => [e.name, your(e.name)]) }, name); return Object.fromEntries(Object.entries(rest).map(([k, v]) => [k, [first, ...v]])); }
  const c = commandOf(p); return c && shapes(c, name);
}
function shapes({ command, args, env }, name) {
  const add = `claude mcp add ${env.map(([k, v]) => `--env ${k}=${quote(v)} `).join('')}--transport stdio ${name} -- ${[command, ...args].map(quote).join(' ')}`;
  const body = (f) => ({ command, args, ...(env.length ? { env: Object.fromEntries(env.map(([k, v]) => [k, f ? f(k, v) : v])) } : {}) }), blank = env.some(([, v]) => v.includes('YOUR_')) || args.some((a) => a.includes('YOUR_')), swap = blank ? [text('replace every YOUR_ word with your own.')] : [], hide = (f) => (k, v) => (v === your(k) ? f(k) : v), held = env.filter(([k, v]) => v === your(k)).map(([k]) => `\`${k}\``), keep = held.length ? [text(`set ${held.slice(0, 4).join(', ')}${held.length > 4 ? ' and the others' : ''} in your terminal first, so ${held.length > 1 ? 'they are' : 'it is'} not in the file.`)] : [], left = args.some((a) => a.includes('YOUR_')) ? [text('replace the YOUR_ words in args.')] : [];
  return {
    code: [code(add, 'in a terminal'), ...swap, text(`\`claude mcp get ${name}\` says if it started.`)],
    claude: [text('open **settings**, **developer**, **edit config**, add this, then quit claude fully and open it again.'), code(json({ mcpServers: { [name]: body() } }), 'claude_desktop_config.json'), ...swap, ...(command === 'npx' ? [text('on windows, write `cmd` as the command and put `/c` and `npx` in front of the args.')] : [])],
    codex: [code(`codex mcp add ${name}${env.map(([k, v]) => ` --env ${k}=${quote(v)}`).join('')} -- ${[command, ...args].map(quote).join(' ')}`, 'in a terminal'), ...swap],
    cursor: [code(json({ mcpServers: { [name]: body(hide((k) => `\${env:${k}}`)) } }), 'in ~/.cursor/mcp.json, or .cursor/mcp.json in one project'), ...keep, ...left],
    vscode: [code(json({ mcpServers: { [name]: { type: 'stdio', ...body(hide((k) => `\${${k}}`)), tools: ['*'] } } }), 'in .mcp.json at the top of your project, or ~/.copilot/mcp-config.json for all of them'), ...keep, ...left],
    dusk: [text('open **plugins**, **MCP servers**, **add server** and paste this. bots can use it once its test passes.'), code(add, 'paste the whole line'), ...(blank ? [text('it asks for each YOUR_ word in a field of its own.')] : [])],
  };
}
