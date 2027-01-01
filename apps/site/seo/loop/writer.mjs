// who writes: codex first, claude when codex is missing, signed out or over its limit. both work from the same desk, a
// folder with the page record, the facts and the notes, and hand back the record in page.json
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { cleanEnv } from './claude.mjs';

// codex cannot write today; claude takes over
export class CodexDown extends Error {}

// codex's shell can read the whole disk whatever its sandbox mode, so everything that touches this machine is switched
// off: it gets the desk in the prompt, the web through openai's own search, and answers in words (codex-cli 0.177.3, 0.166.0)
const OFF = ['shell_tool', 'unified_exec', 'hooks', 'plugins', 'remote_plugin', 'apps', 'multi_agent', 'browser_use', 'browser_use_external', 'computer_use', 'image_generation', 'view_image'];
export const codexArgs = ({ model, effort, answer, search = true }) => ['exec', '--ignore-user-config', '--ignore-rules', '--ephemeral', '--skip-git-repo-check', '-s', 'read-only', ...OFF.flatMap((f) => ['--disable', f]),
  '-c', `web_search="${search ? 'live' : 'disabled'}"`, '-c', `model_reasoning_effort="${effort}"`, '-c', 'approval_policy="never"', '-c', 'project_doc_max_bytes=0', '-m', model, '-o', answer, '-'];

export function runCodex({ bin, model, effort, cwd, prompt, state, search = true, minutes = 40, env = process.env }) {
  state.spend('codex');
  const answer = path.join(cwd, 'answer.txt');
  fs.rmSync(answer, { force: true });
  return new Promise((resolve, reject) => {
    const child = spawn(bin, codexArgs({ model, effort, answer, search }), { cwd, env: { ...cleanEnv(env), ...(env.CODEX_HOME ? { CODEX_HOME: env.CODEX_HOME } : {}) }, stdio: ['pipe', 'ignore', 'pipe'] });
    let err = '';
    const timer = setTimeout(() => { child.kill('SIGTERM'); setTimeout(() => child.kill('SIGKILL'), 5000).unref(); }, minutes * 60_000);
    child.stderr.on('data', (d) => { err = (err + d).slice(-20_000); });
    child.on('error', (e) => { clearTimeout(timer); reject(new CodexDown(`could not start ${bin}: ${e.message}`)); });
    child.on('close', (code, signal) => {
      clearTimeout(timer);
      if (signal) return reject(new Error(`codex was stopped after ${minutes} minutes`));
      const text = fs.existsSync(answer) ? fs.readFileSync(answer, 'utf8').trim() : '';
      if (code === 0 && text) return resolve(text);
      // whatever stopped it, asking again today would most likely end the same way
      reject(new CodexDown(`codex answered nothing: ${err.split('\n').filter((l) => /error|limit|log ?in|unauthor|not supported/i.test(l)).slice(-2).join(' ').slice(0, 300) || `exit ${code}`}`));
    });
    child.stdin.on('error', () => {});
    child.stdin.end(prompt);
  });
}

const SKIP_IN_PACKET = new Set(['answer.txt', 'said.txt']);
export function packet(desk) {
  const files = fs.readdirSync(desk, { recursive: true }).map(String).filter((f) => fs.statSync(path.join(desk, f)).isFile() && !SKIP_IN_PACKET.has(f)).sort((a, b) => Number(a === 'page.json') - Number(b === 'page.json') || a.localeCompare(b));
  return files.map((f) => `<file name="${f}">\n${fs.readFileSync(path.join(desk, f), 'utf8').trim()}\n</file>`).join('\n\n');
}
// {"record": {...}, "note": "..."} or {"skip": "why"}, also when it came wrapped in a code fence
export function readAnswer(text) {
  const from = text.indexOf('{'), to = text.lastIndexOf('}');
  let data = null; try { data = JSON.parse(text.slice(from, to + 1)); } catch { /* said below */ }
  if (data?.skip) return { text: `SKIP: ${data.skip}` };
  if (!data?.record) throw new Error('codex did not answer with a page record');
  return { text: String(data.note || ''), record: data.record };
}

const HOW_CODEX = `HOW TO ANSWER
You have no files and no shell. The folder's files are below. Any AGENTS.md you were given is about coding work and does not apply.
Use web search to open and read pages. Answer with one JSON object and nothing around it:
{"record": <the whole page record, every field, as page.json should be>, "note": "<the one plain line>"} or {"skip": "<the reason>"}`;

export function writerFor({ settings, state, claude, log, codex = runCodex }) {
  let down = settings.writer === 'codex' ? null : 'claude is set as the writer';
  const write = async ({ desk, prompt }) => {
    if (!down) try {
      const said = readAnswer(await codex({ bin: settings.codex, model: settings.codexModel, effort: settings.codexEffort, cwd: desk, state, prompt: `${prompt}\n${HOW_CODEX}\n\n${packet(desk)}\n` }));
      if (said.record) fs.writeFileSync(path.join(desk, 'page.json'), JSON.stringify(said.record, null, 2) + '\n');
      return { text: said.text, by: 'codex' };
    } catch (err) { if (!(err instanceof CodexDown)) throw err; down = err.message; log(`  ${down}. claude writes for the rest of today`); }
    return { ...(await claude({ cwd: desk, prompt, tools: ['Read', 'Edit', 'Write', 'Grep', 'Glob', 'WebSearch', 'WebFetch'] })), by: 'claude' };
  };
  return write;
}
