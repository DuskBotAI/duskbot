// node --test apps/site/server.node-test.mjs
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import test from 'node:test';

test('a path too long for the disk is a 404, and the site keeps answering', async (t) => {
  const port = 20000 + Math.floor(Math.random() * 20000);
  const server = spawn(process.execPath, ['server.js', 'landing'], { cwd: new URL('.', import.meta.url), env: { ...process.env, PORT: String(port), MONGODB_URI: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
  t.after(() => server.kill());
  // its first line comes before it listens, so wait for the one that says so
  await new Promise((resolve) => { let said = ''; server.stdout.on('data', (chunk) => { said += chunk; if (said.includes(`127.0.0.1:${port}`)) resolve(); }); });
  const base = `http://127.0.0.1:${port}`;
  for (const name of ['a'.repeat(300), `${'a/'.repeat(600)}x`, 'M9.205 8.658v-2.26c0-.19.072-.333.238-.428l4.543-2.616'.repeat(6)]) {
    const answer = await fetch(`${base}/landing/art/logos/${encodeURIComponent(name)}`);
    assert.equal(answer.status, 404);
  }
  assert.equal(server.exitCode, null);
  assert.equal((await fetch(`${base}/healthz`)).status, 200);
});

test('the model list carries a tag, and asking again with it answers 304 with no body', async (t) => {
  const port = 20000 + Math.floor(Math.random() * 20000);
  const server = spawn(process.execPath, ['server.js', 'landing'], { cwd: new URL('.', import.meta.url), env: { ...process.env, PORT: String(port), MONGODB_URI: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
  t.after(() => server.kill());
  await new Promise((resolve) => { let said = ''; server.stdout.on('data', (chunk) => { said += chunk; if (said.includes(`127.0.0.1:${port}`)) resolve(); }); });
  const url = `http://127.0.0.1:${port}/releases/models.json`;
  const first = await fetch(url);
  assert.equal(first.status, 200);
  const etag = first.headers.get('etag');
  assert.match(etag ?? '', /^W\/"[0-9a-f]{8}"$/);
  assert.equal(first.headers.get('cache-control'), 'no-cache');
  const again = await fetch(url, { headers: { 'if-none-match': etag } });
  assert.equal(again.status, 304);
  assert.equal(await again.text(), '');
  assert.equal((await fetch(url, { headers: { 'if-none-match': 'W/"00000000"' } })).status, 200);
});

test('an assistant that asks for markdown gets the page as markdown, a browser gets html', async (t) => {
  const port = 20000 + Math.floor(Math.random() * 20000);
  const server = spawn(process.execPath, ['server.js', 'landing'], { cwd: new URL('.', import.meta.url), env: { ...process.env, PORT: String(port), MONGODB_URI: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
  t.after(() => server.kill());
  await new Promise((resolve) => { let said = ''; server.stdout.on('data', (chunk) => { said += chunk; if (said.includes(`127.0.0.1:${port}`)) resolve(); }); });
  const get = (at, accept) => fetch(`http://127.0.0.1:${port}${at}`, { headers: accept ? { accept } : {} });
  for (const [at, page] of [['/', '/'], ['/pricing', '/pricing']]) {
    const asked = await get(at, 'text/markdown, text/html;q=0.8');
    assert.equal(asked.headers.get('content-type'), 'text/markdown; charset=utf-8');
    assert.equal(asked.headers.get('cache-control'), 'no-store');
    assert.equal(asked.headers.get('x-robots-tag'), 'noindex');
    assert.equal(asked.headers.get('link'), `<https://dusk.bot${page}>; rel="canonical"`);
    assert.match(await asked.text(), /^---\ntitle: /);
    for (const accept of [undefined, 'text/html,application/xhtml+xml,*/*;q=0.8', 'text/html, text/markdown;q=0.5']) {
      const html = await get(at, accept);
      assert.equal(html.headers.get('content-type'), 'text/html; charset=utf-8');
      assert.equal(html.headers.get('x-robots-tag'), null);
    }
  }
  const direct = await get('/pricing.md');
  assert.equal(direct.status, 200);
  assert.equal(direct.headers.get('link'), '<https://dusk.bot/pricing>; rel="canonical"');
  assert.equal((await get('/nothing-here', 'text/markdown')).status, 404);
});
