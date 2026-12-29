// node --test apps/site/server.node-test.mjs
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

test('a path too long for the disk is a 404, and the site keeps answering', async (t) => {
  const { base, server } = await startSite(t);
  for (const name of ['a'.repeat(300), `${'a/'.repeat(600)}x`, 'M9.205 8.658v-2.26c0-.19.072-.333.238-.428l4.543-2.616'.repeat(6)]) {
    const answer = await fetch(`${base}/landing/art/logos/${encodeURIComponent(name)}`);
    assert.equal(answer.status, 404);
  }
  assert.equal(server.exitCode, null);
  assert.equal((await fetch(`${base}/healthz`)).status, 200);
});

test('the model list carries a tag, and asking again with it answers 304 with no body', async (t) => {
  const { base } = await startSite(t);
  const url = `${base}/releases/models.json`;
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
  const { base } = await startSite(t);
  const get = (at, accept) => fetch(`${base}${at}`, { headers: accept ? { accept } : {} });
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

async function startSite(t) {
  const port = 20000 + Math.floor(Math.random() * 20000);
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'dusk-site-'));
  const server = spawn(process.execPath, ['server.js', 'landing'], { cwd: new URL('.', import.meta.url), env: { ...process.env, PORT: String(port), MONGODB_URI: '', DUSK_WAITLIST_FILE: path.join(data, 'waitlist.jsonl'), DUSK_STATUS_DIR: data, DUSK_STATUS: 'still', DUSK_HOME_ONLY: '', DUSK_NO_INDEX: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
  const closed = new Promise((resolve) => server.once('close', resolve));
  t.after(async () => {
    server.kill();
    await closed;
    fs.rmSync(data, { recursive: true, force: true });
  });
  await new Promise((resolve, reject) => {
    let said = '';
    const timeout = setTimeout(() => reject(new Error('site did not start')), 10_000);
    server.once('error', reject);
    server.stdout.on('data', (chunk) => {
      said += chunk;
      if (said.includes(`127.0.0.1:${port}`)) { clearTimeout(timeout); resolve(); }
    });
    closed.then((code) => { clearTimeout(timeout); reject(new Error(`site exited (${code})`)); });
  });
  // fetch normalizes the path before sending it; a raw request does not
  const get = (address, { accept, method = 'GET' } = {}) => new Promise((resolve, reject) => {
    http.request({ host: '127.0.0.1', port, path: address, method, headers: accept ? { accept } : {} }, (res) => {
      let body = '';
      res.on('data', (chunk) => { body += chunk; }).on('end', () => resolve({ status: res.statusCode, headers: res.headers, body }));
    }).on('error', reject).end();
  });
  return { get, server, base: `http://127.0.0.1:${port}` };
}

test('the index.html address of a page redirects to its canonical address, with the query', async (t) => {
  const { get } = await startSite(t);
  for (const [from, to] of [
    ['/index.html', '/'],
    ['/index.html?ref=x', '/?ref=x'],
    ['/pricing/index.html', '/pricing'],
    ['/pricing/index.html?a=1&b=%2F', '/pricing?a=1&b=%2F'],
    ['/docs/faq/index.html', '/docs/faq'],
    ['/status/index.html', '/status'],
    ['/pricing/?a=1', '/pricing?a=1'],
  ]) {
    for (const options of [{}, { method: 'HEAD' }, { accept: 'text/markdown' }]) {
      const answer = await get(from, options);
      assert.equal(answer.status, 308, from);
      assert.equal(answer.headers.location, to);
    }
    const page = await get(to);
    assert.equal(page.status, 200);
    assert.ok(page.body.includes(`<link rel="canonical" href="https://dusk.bot${to.split('?')[0]}">`), to);
  }
  for (const path of ['/nothing-here/index.html', '/releases/index.html']) assert.equal((await get(path)).status, 404, path);
  for (const path of ['/404.html', '/robots.txt', '/releases/models.json', '/pricing.md']) assert.equal((await get(path)).status, 200, path);
});

test('a page redirect never leaves the site', async (t) => {
  const { get } = await startSite(t);
  for (const path of ['//evil.example/..%2fpricing/', '//evil.example/..%2fpricing/index.html', '/\\evil.example/..%2fpricing/', '//pricing/', '//pricing/index.html']) {
    const answer = await get(path);
    assert.equal(answer.status, 308, path);
    assert.equal(answer.headers.location, '/pricing', path);
  }
  assert.equal((await get('//')).headers.location, '/');
});

test('markdown is negotiated by preference, and names its page wherever it is read', async (t) => {
  const { get } = await startSite(t);
  for (const [path, copy, page] of [['/', '/index.md', '/'], ['/docs/faq', '/docs/faq.md', '/docs/faq'], ['/status', '/status.md', '/status']]) {
    const direct = await get(copy), asked = await get(path, { accept: 'text/markdown, */*' });
    assert.equal(asked.body, direct.body, path);
    assert.ok(direct.body.includes(`\nurl: https://dusk.bot${page}\n`), path);
    for (const answer of [direct, asked]) {
      assert.equal(answer.headers['content-type'], 'text/markdown; charset=utf-8');
      assert.equal(answer.headers.link, `<https://dusk.bot${page}>; rel="canonical"`);
      assert.equal(answer.headers['x-robots-tag'], 'noindex');
    }
    assert.equal(asked.headers.vary, 'Accept, Accept-Encoding');
    for (const accept of ['text/markdown, text/html', 'text/markdown;q=0.6, text/html;q=0, */*']) {
      assert.equal((await get(path, { accept })).body, direct.body, accept);
    }
    for (const accept of ['text/markdown;q=0.5, */*;q=0.8', 'text/markdown;q=0.5, text/*', 'text/markdown;q=0, */*;q=0.1', 'text/html, text/markdown', '*/*']) {
      const html = await get(path, { accept });
      assert.equal(html.headers['content-type'], 'text/html; charset=utf-8', accept);
      assert.equal(html.headers.vary, 'Accept, Accept-Encoding');
      assert.equal(html.headers['x-robots-tag'], undefined);
    }
  }
});
