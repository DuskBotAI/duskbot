// the shared fact files and the way a page names a fact (seo/facts.mjs)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fact, resolveFacts, UNSAID } from '../facts.mjs';
import { lint } from '../factory/gate.mjs';

const files = ['products', 'models', 'agents', 'commands-coding', 'commands-assistants', 'commands-claude', 'mcp'];
const read = (f) => JSON.parse(fs.readFileSync(new URL(`../facts/${f}.json`, import.meta.url), 'utf8'));

test('every fact has a value with a source and a day, or says where it was looked for', () => {
  for (const f of files) for (const [id, item] of Object.entries(read(f).items)) for (const [k, v] of Object.entries(item.facts)) {
    const at = `${f}: ${id}.${k}`;
    if (v.value === null) { assert.ok(v.note, `${at} is empty without a note`); continue; }
    assert.match(v.source || '', /^https:\/\//, at); assert.match(v.checked || '', /^\d{4}-\d\d-\d\d$/, at); assert.ok(v.label, at);
    assert.ok(!JSON.stringify(v).includes('—'), `${at} has an em dash`);
  }
});
test('a fact is printed, cited and drawn as a row, and one source is listed once', () => {
  const a = fact('models.gpt-6.3-astra.context_window'), b = fact('models.claude-opus-5-6.context_window');
  const r = resolveFacts({ path: '/x', answer: 'it reads {{models.gpt-6.3-astra.context_window}}.[^models.gpt-6.3-astra.context_window]', sources: [{ label: 'own', url: 'https://example.com', checked: '2026-12-28' }],
    compare: { cols: ['a', 'b'], rows: [{ fact: 'models.context_window', of: ['gpt-6.3-astra', 'claude-opus-5-6'], label: 'context' }] } });
  assert.equal(r.answer, `it reads ${a.value}.[^2]`.replace('[^2]', `[^${r.sources.findIndex((s) => s.url === a.source) + 1}]`));
  assert.deepEqual(r.compare.rows[0].cells, [a.value, b.value]);
  assert.equal(new Set(r.sources.map((s) => s.url)).size, r.sources.length);
});
test('an unknown fact stops the page, an unpublished one says so in a table and is refused in a sentence', () => {
  assert.throws(() => resolveFacts({ path: '/x', answer: '{{models.nope.context_window}}' }), /no fact called/);
  const items = read('products').items, [id, k] = Object.entries(items).flatMap(([i, x]) => Object.entries(x.facts).filter(([, v]) => v.value === null).map(([f]) => [i, f]))[0];
  assert.throws(() => resolveFacts({ path: '/x', answer: `{{products.${id}.${k}}}` }), /not published/);
  assert.equal(resolveFacts({ path: '/x', table: { rows: [{ fact: `products.${k}`, of: [id] }] } }).table.rows[0].cells[0], UNSAID);
});
test('records that name no fact are left alone', () => { const r = { path: '/x', answer: 'plain [^1]', sources: [] }; assert.equal(resolveFacts(r), r); });
test('the gate refuses a danger flag before its risk, typed prices, tests nobody ran and a second mention of us', () => {
  const base = { type: 'guide', review: { status: 'needs_review' } };
  assert.match(lint({ ...base, answer: 'run `claude --dangerously-skip-permissions`. it can delete files.' }).join(), /before it says what the risk is/);
  assert.deepEqual(lint({ ...base, answer: 'the risk is a deleted folder. the flag is `--dangerously-skip-permissions`.' }), []);
  assert.match(lint({ ...base, answer: 'pro is $20 a month.' }).join(), /types a plan price/);
  assert.match(lint({ ...base, answer: 'we tested both.' }).join(), /tested/);
  assert.match(lint({ ...base, answer: 'we make dusk bot. dusk bot is nice.' }).join(), /2 times/);
});
