// what the loop keeps between runs, outside git because the repo is public and this is private search data: snapshots,
// history, the tracked lists, daily spend, logs, reports, the lock and the kill switch
import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

export class BudgetSpent extends Error {}

const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (err) { return err.code === 'EPERM'; } };

export class State {
  // dry keeps everything in memory: reads see the disk, writes never reach it
  constructor(dir, { dry = false, caps = {}, today, log = console.log } = {}) {
    Object.assign(this, { dir, dry, caps, today, log, memory: new Map() });
    if (!dry) fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  }
  file(name) { return path.join(this.dir, name); }

  readText(name, fallback = '') {
    if (this.memory.has(name)) return this.memory.get(name);
    try { return fs.readFileSync(this.file(name), 'utf8'); } catch (err) { if (err.code === 'ENOENT') return fallback; throw err; }
  }
  writeText(name, text) {
    if (this.dry) { this.memory.set(name, text); return; }
    const to = this.file(name), tmp = `${to}.${process.pid}.tmp`;
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.writeFileSync(tmp, text, { mode: 0o600 });
    fs.renameSync(tmp, to);
  }
  read(name, fallback) { const text = this.readText(name, null); return text === null ? fallback : JSON.parse(text); }
  write(name, value) { this.writeText(name, JSON.stringify(value, null, 1) + '\n'); }

  // the kill switch: a file called STOP, with the reason in it if you like
  stopped() { try { return fs.readFileSync(this.file('STOP'), 'utf8').trim() || 'no reason given'; } catch (err) { if (err.code === 'ENOENT') return null; throw err; } }

  // one count per day and kind, written down before the call it pays for, so a run that dies never spends twice
  spent(kind) { return this.read(`spend/${this.today}.json`, {})[kind] || 0; }
  left(kind) { return Math.max(0, (this.caps[kind] ?? 0) - this.spent(kind)); }
  spend(kind, n = 1) {
    if (this.left(kind) < n) throw new BudgetSpent(`today's ${kind} cap (${this.caps[kind]}) is used up`);
    this.write(`spend/${this.today}.json`, { ...this.read(`spend/${this.today}.json`, {}), [kind]: this.spent(kind) + n });
  }

  // returns an unlock function, or null while another run is going. a lock left by a dead run is taken over
  lock() {
    if (this.dry) return () => {};
    const file = this.file('lock'), guard = this.file('lock.takeover'), token = randomUUID();
    const take = () => { try { fs.writeFileSync(file, JSON.stringify({ pid: process.pid, token, since: new Date().toISOString() }), { flag: 'wx' }); return true; } catch (err) { if (err.code === 'EEXIST') return false; throw err; } };
    const holder = () => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return {}; } };
    const unlock = () => { if (holder().token === token) fs.rmSync(file, { force: true }); };
    if (take()) return unlock;
    // a run is cut off long before 12 hours (systemd), so an older lock is a dead one whose process number was reused
    const age = (f) => { try { return Date.now() - fs.statSync(f).mtimeMs; } catch { return 0; } };
    const running = () => age(file) < 12 * 3600_000 && (alive(holder().pid) || (!holder().pid && age(file) < 5000));
    if (running()) return null;
    if (fs.existsSync(guard) && age(guard) > 600_000) fs.rmSync(guard, { force: true });
    // only one of several late runs may clear the dead lock
    try { fs.writeFileSync(guard, String(process.pid), { flag: 'wx' }); } catch (err) { if (err.code === 'EEXIST') return null; throw err; }
    try {
      if (fs.existsSync(file) && running()) return null;
      fs.rmSync(file, { force: true });
      return take() ? unlock : null;
    } finally { fs.rmSync(guard, { force: true }); }
  }
}
