// runs `claude -p` in a folder of its own. --restricted keeps its file tools inside that folder and takes the shell away,
// --safe-mode leaves out this machine's own settings, hooks and memory, and the environment it gets has no keys in it
// (claude code 2.1.314)
import { spawn } from 'node:child_process';

// the owner has to sign in again, or the plan's usage is spent: no point in asking again today
export class ClaudeDown extends Error {}

const KEEP = ['PATH', 'HOME', 'USER', 'LOGNAME', 'LANG', 'LC_ALL', 'TMPDIR', 'SHELL', 'CLAUDE_CONFIG_DIR', 'CLAUDE_CODE_OAUTH_TOKEN'];
export const cleanEnv = (env) => Object.fromEntries(KEEP.filter((k) => env[k] !== undefined).map((k) => [k, env[k]]));

export function claudeArgs({ tools, schema, model }) {
  return ['-p', '--restricted', '--safe-mode', '--strict-mcp-config', '--permission-mode', 'dontAsk', '--no-session-persistence', '--output-format', 'json', '--model', model,
    '--tools', tools.join(','), ...(tools.length ? ['--allowedTools', tools.join(',')] : []), ...(schema ? ['--json-schema', JSON.stringify(schema)] : [])];
}

export function runClaude({ bin, model, cwd, prompt, tools = [], schema, state, minutes = 20, env = process.env }) {
  state.spend('claude');
  return new Promise((resolve, reject) => {
    const child = spawn(bin, claudeArgs({ tools, schema, model }), { cwd, env: cleanEnv(env), stdio: ['pipe', 'pipe', 'pipe'] });
    let out = '', err = '';
    const timer = setTimeout(() => { child.kill('SIGTERM'); setTimeout(() => child.kill('SIGKILL'), 5000).unref(); }, minutes * 60_000);
    child.stdout.on('data', (d) => { out += d; }); child.stderr.on('data', (d) => { err += d; });
    child.on('error', (e) => { clearTimeout(timer); reject(new ClaudeDown(`could not start ${bin}: ${e.message}`)); });
    child.on('close', (code, signal) => {
      clearTimeout(timer);
      if (signal) return reject(new Error(`claude was stopped after ${minutes} minutes`));
      let data; try { data = JSON.parse(out); } catch { data = null; }
      const said = String(data?.result || err || out).slice(0, 300);
      if (code !== 0 || !data || data.is_error) return reject(/log ?in|authenticat|oauth|credential|usage limit|limit reached|hit your|401|credit/i.test(said) ? new ClaudeDown(said) : new Error(`claude failed: ${said}`));
      if (schema && !data.structured_output) return reject(new Error('claude gave no structured answer'));
      resolve({ text: String(data.result || ''), data: data.structured_output, denied: (data.permission_denials || []).length });
    });
    child.stdin.on('error', () => {});
    child.stdin.end(prompt);
  });
}
