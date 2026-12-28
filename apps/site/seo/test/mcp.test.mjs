// pages about one mcp server: the setup lines worked out from seo/facts/mcp.json, and the page's place in the hub
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { setups, splitCommand, glanceFacts, CLIENTS, KINDS } from '../mcp.mjs';
import { resolveFacts, serverFacts } from '../facts.mjs';
import { namesFacts } from '../loop/truth.mjs';
import { inGroup } from '../templates.mjs';
import { lint } from '../factory/gate.mjs';
import { HUBS, loadRecords } from '../records.mjs';

const book = JSON.parse(fs.readFileSync(new URL('../facts/mcp.json', import.meta.url), 'utf8')).items;
const url = (connect, address = 'https://mcp.example.com/mcp') => ({ name: 'Example', facts: { address: { value: address } }, connect: { via: 'url', name: 'example', ...connect } });
const command = (connect, value) => ({ name: 'Example', facts: { command: { value } }, connect: { via: 'command', name: 'example', ...connect } });
const codeOf = (item, id) => setups(item).find((s) => s.id === id).steps.filter((x) => x.code).map((x) => x.code).join('\n');

test('a remote server with browser sign-in', () => {
  const item = url({ auth: 'oauth' });
  assert.equal(codeOf(item, 'claude-code'), 'claude mcp add --transport http example https://mcp.example.com/mcp');
  assert.equal(codeOf(item, 'codex'), 'codex mcp add example --url https://mcp.example.com/mcp');
  assert.deepEqual(JSON.parse(codeOf(item, 'cursor')), { mcpServers: { example: { url: 'https://mcp.example.com/mcp' } } });
  assert.equal(codeOf(item, 'claude'), 'https://mcp.example.com/mcp');
});
test('an address with a query is quoted for the shell and bare everywhere else', () => {
  const at = 'https://mcp.example.com/mcp?project=x&read_only=true', item = url({ auth: 'oauth' }, at);
  assert.equal(codeOf(item, 'claude-code'), `claude mcp add --transport http example "${at}"`); assert.equal(codeOf(item, 'codex'), `codex mcp add example --url "${at}"`); assert.equal(codeOf(item, 'claude'), at);
});
test('a token stays in its variable and never in the line', () => {
  const item = url({ auth: 'bearer', secret: { env: 'EXAMPLE_TOKEN' } });
  assert.match(codeOf(item, 'claude-code'), /--header "Authorization: Bearer \$EXAMPLE_TOKEN"$/);
  assert.match(codeOf(item, 'codex'), /--bearer-token-env-var EXAMPLE_TOKEN$/);
  assert.equal(JSON.parse(codeOf(item, 'cursor')).mcpServers.example.headers.Authorization, 'Bearer ${env:EXAMPLE_TOKEN}');
  assert.match(codeOf(url({ auth: 'header', secret: { env: 'EXAMPLE_KEY', header: 'X-Key' } }), 'codex'), /env_http_headers = \{ "X-Key" = "EXAMPLE_KEY" \}/);
  assert.throws(() => setups(url({ auth: 'bearer' })), /secret\.env/);
});
test('a local server keeps its words, its quotes and its settings', () => {
  const item = command({ env: { API_URL: 'http://localhost:3000', NOTE: 'two words' } }, 'npx -y example-mcp@1.2.3 "/Users/you/My Files"');
  assert.deepEqual(splitCommand(item.facts.command.value), ['npx', '-y', 'example-mcp@1.2.3', '/Users/you/My Files']);
  assert.equal(codeOf(item, 'claude-code'), 'claude mcp add example --env API_URL=http://localhost:3000 --env NOTE="two words" -- npx -y example-mcp@1.2.3 "/Users/you/My Files"');
  assert.deepEqual(JSON.parse(codeOf(item, 'claude')).mcpServers.example, { command: 'npx', args: ['-y', 'example-mcp@1.2.3', '/Users/you/My Files'], env: { API_URL: 'http://localhost:3000', NOTE: 'two words' } });
  assert.match(codeOf(item, 'codex'), /^codex mcp add example --env /);
});
test('an app that cannot use the server says why and shows no setup', () => {
  const out = setups(url({ auth: 'oauth' }), { skip: { claude: 'not on its list.' }, notes: { codex: 'a note.' } });
  assert.equal(out.length, CLIENTS.length);
  assert.deepEqual(out.find((s) => s.id === 'claude'), { id: 'claude', name: CLIENTS[1][1], skip: 'not on its list.' });
  assert.equal(out.find((s) => s.id === 'codex').steps.at(-1).text, 'a note.');
  assert.deepEqual(setups(url({ auth: 'oauth' }), { steps: { codex: [{ code: 'other' }] } }).find((s) => s.id === 'codex').steps, [{ code: 'other' }]);
});
test('every server in the fact file has a setup, a kind and facts the page can cite', () => {
  for (const [id, item] of Object.entries(book)) {
    assert.ok(KINDS[item.kind], `${id}: kind ${item.kind}`); assert.equal(setups(item).length, CLIENTS.length, id);
    for (const f of ['made_by', 'runs', 'sign_in']) assert.ok(item.facts[f]?.value, `${id}: ${f}`);
    assert.ok(glanceFacts(item).length >= 4, id);
    for (const [k, f] of Object.entries(item.facts)) assert.ok(f.quote?.length >= 8, `${id}.${k} has no quote`);
  }
});
test('a page names its server once, and the daily loop knows which facts it rests on', () => {
  const id = Object.keys(book)[0], r = resolveFacts({ path: `/mcp/${id}`, server: id, sources: [] });
  assert.equal(r.mcp.name, book[id].name);
  assert.ok(r.mcp.glance.every((row) => r.sources[row.src[0] - 1]?.url.startsWith('https://')));
  assert.deepEqual([...namesFacts({ server: id })].sort(), serverFacts(id).map((f) => `mcp.${id}.${f}`).sort());
  assert.throws(() => resolveFacts({ path: '/mcp/nope', server: 'nope' }), /no server called nope/);
});
test('the row about dusk bot may name it, the rest of the page once and with we make it', () => {
  const page = { type: 'mcp', review: { status: 'needs_review' }, apps: { notes: { dusk: 'dusk bot asks. dusk bot waits.', codex: 'plain.' } } };
  assert.deepEqual(lint(page), []);
  assert.match(lint({ ...page, answer: 'use dusk bot.' }).join(), /without saying we make it/);
});
test('every server page sits in exactly one group of the hub', () => {
  for (const r of loadRecords().filter((x) => x.type === 'mcp')) assert.equal(HUBS.mcp.groups.filter((g) => inGroup(g, r)).length, 1, r.path);
  assert.ok(inGroup({ types: ['guide'] }, { type: 'guide' }));
});
