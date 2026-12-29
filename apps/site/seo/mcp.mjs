// the setup a page about one mcp server prints for each app, worked out from its entry in seo/facts/mcp.json. the address or
// the command is a fact there (facts.address, facts.command), so a correction reaches every line on the page at once.
// an entry's connect says how it signs in:
//   via: "url" or "command"; name: what the server is called in the reader's setup
//   auth: "oauth" (sign in in the browser), "none", "bearer" (a token), "header" (a key in its own header), "client" (an
//         oauth app the reader registers first)
//   secret: { env, header?, prefix? }   the variable that holds the token, the header it goes in and what stands before it
//   env: { NAME: "what to put there" }  settings a local command needs
// a page adds its own words per app under "apps": steps (in place of the ones worked out here, when the maker has a better way
// in for that app: a plugin, or a client id of its own), notes (a line under that app's setup) and skip (why it cannot use the server). unlisted: true where the entry
// in claude's own connectors list is a different thing
export const CLIENTS = [['claude-code', 'claude code'], ['claude', 'claude, on the web and in the desktop app'], ['codex', 'codex'], ['cursor', 'cursor (now grok build)'], ['dusk', 'dusk bot, which we make']];
const AUTHS = new Set(['oauth', 'none', 'bearer', 'header', 'client']);
const json = (v) => JSON.stringify(v, null, 2);
// a command line as its words. double and single quotes hold a word together
export const splitCommand = (line) => (line.match(/(?:"[^"]*"|'[^']*'|[^\s"'])+/g) || []).map((w) => w.replace(/^(["'])([\s\S]*)\1$/, '$2'));

// [{ id, name, steps: [{ text } or { code, label }] }], or { skip } where an app cannot use the server
export function setups(item, apps = {}) {
  const c = item.connect, at = item.facts.address?.value, line = item.facts.command?.value, { name } = c, s = c.secret || {};
  if (!AUTHS.has(c.auth || 'none') || !/^[a-z0-9-]+$/.test(name || '') || !(c.via === 'url' ? at : line)) throw new Error(`seo/facts/mcp.json: ${item.name} has no usable connect`);
  if (['bearer', 'header'].includes(c.auth) && c.via === 'url' && !/^[A-Z][A-Z0-9_]*$/.test(s.env || '')) throw new Error(`seo/facts/mcp.json: ${item.name} needs secret.env`);
  // a shell reads ? and & in a bare address as its own
  const typed = /[?&*#;$]/.test(at || '') ? `"${at}"` : at;
  const text = (t) => ({ text: t }), code = (value, label) => ({ code: value, label });
  const remote = c.via === 'url', header = c.auth === 'header' ? s.header : 'Authorization', prefix = c.auth === 'bearer' ? 'Bearer ' : s.prefix || '', keyed = c.auth === 'bearer' || c.auth === 'header';
  const env = Object.entries(c.env || {}), words = line ? splitCommand(line) : [];
  const flags = env.map(([k, v]) => ` --env ${k}=${/[^\w./:@-]/.test(v) ? `"${v}"` : v}`).join('');
  const local = { command: words[0], args: words.slice(1), ...(env.length ? { env: Object.fromEntries(env) } : {}) };
  const out = {
    'claude-code': remote
      ? [code(`claude mcp add --transport http ${name} ${typed}${keyed ? ` --header "${header}: ${prefix}$${s.env}"` : ''}${c.auth === 'client' ? ' --client-id YOUR_CLIENT_ID --client-secret' : ''}`, 'run this in a terminal'),
        ...(['oauth', 'client'].includes(c.auth) ? [text(`then open claude code, type \`/mcp\`, pick **${name}** and sign in.`)] : keyed ? [text(`put your key in \`${s.env}\` first, written \`$env:${s.env}\` in powershell. claude code saves the finished header in your own settings file.`)] : [])]
      : [code(`claude mcp add ${name}${flags} -- ${line}`, 'run this in a terminal'), ...(env.length ? [text('swap the example values for your own.')] : [])],
    claude: remote
      ? [text(`${apps.unlisted ? 'open the connectors page, press' : `if the connectors page already lists ${item.name.toLowerCase()} and its tools cover your job, connect it there. for this exact address, press`} **+ add**, then **add custom connector**, and paste ${apps.unlisted ? 'this address' : 'it'}.${c.auth === 'client' ? ' under sign-in method choose **your own oauth client** and enter your client id and secret.' : keyed ? ` under sign-in method choose **api key**, and send it as **${header}${prefix.trim() === 'Bearer' ? ': Bearer' : ''}**.` : ''}`), code(at, 'server address'),
        text('claude reaches the server from anthropic\'s cloud, so it must be on the public internet. on a team or enterprise plan an owner, or an enterprise role that may manage connectors, adds a custom one first.')]
      : [text('claude desktop only: a local server does not reach claude.ai or the phone app. open **settings**, **desktop app**, **manage** next to extensions, then **edit config** under local mcp servers (**settings**, **developer** in older versions). add this, quit the app fully and open it again.'), code(json({ mcpServers: { [name]: local } }), 'claude_desktop_config.json'), ...(words[0] === 'npx' ? [text('on windows, put `cmd` in `command` and start `args` with `/c` and `npx`.')] : [])],
    codex: remote
      ? c.auth === 'header'
        ? [code(`[mcp_servers.${name}]\nurl = "${at}"\nenv_http_headers = { "${header}" = "${s.env}" }`, 'add this to ~/.codex/config.toml')]
        : [code(`codex mcp add ${name} --url ${typed}${c.auth === 'bearer' ? ` --bearer-token-env-var ${s.env}` : ''}${c.auth === 'client' ? ' --oauth-client-id YOUR_CLIENT_ID' : ''}`, 'run this in a terminal'), ...(['oauth', 'client'].includes(c.auth) ? [text(`codex opens the sign-in by itself. if it doesn't, or to sign in again, run \`codex mcp login ${name}\`.`)] : [])]
      : [code(`codex mcp add ${name}${flags} -- ${line}`, 'run this in a terminal')],
    cursor: [code(json({ mcpServers: { [name]: remote ? { url: at, ...(keyed ? { headers: { [header]: `${prefix}\${env:${s.env}}` } } : {}), ...(c.auth === 'client' ? { auth: { CLIENT_ID: '${env:MCP_CLIENT_ID}', CLIENT_SECRET: '${env:MCP_CLIENT_SECRET}' } } : {}) } : { type: 'stdio', ...local } } }), 'add this to ~/.cursor/mcp.json')],
    dusk: [text('click **Connect apps** in the sidebar, open **MCP servers**, choose **Add server** and paste this. bots can use it once its test passes.'), code(remote ? at : `claude mcp add ${name}${flags} -- ${line}`, remote ? 'server address' : 'setup command'),
      ...(remote && ['oauth', 'client'].includes(c.auth) ? [text(`press **sign in** when it asks.${c.auth === 'client' ? ' your client id and secret go under **sign-in app**.' : ''}`)] : keyed && remote ? [text(`under **edit details**, add a header called \`${header}\`${prefix ? ` whose value is \`${prefix.trim()}\` and your key` : ' with your key'}.`)] : [])],
  };
  return CLIENTS.map(([id, label]) => (apps.skip?.[id] ? { id, name: label, skip: apps.skip[id] } : { id, name: label, steps: [...(apps.steps?.[id] || out[id]), ...(apps.notes?.[id] ? [text(apps.notes[id])] : [])] }));
}

// the facts at the top of the page, in this order, for those the entry has
const GLANCE = [['made_by', 'who makes it'], ['address', 'address'], ['command', 'command'], ['runs', 'where it runs'], ['sign_in', 'sign-in'], ['needs', 'what you need'], ['read_only', 'read-only switch'], ['cost', 'cost']];
export const glanceFacts = (item) => GLANCE.filter(([f]) => item.facts[f]?.value).map(([f, label]) => [f, label, ['address', 'command'].includes(f) ? `\`${item.facts[f].value}\`` : item.facts[f].value]);
export const KINDS = { official: 'official', reference: 'reference project', community: 'community made' };
