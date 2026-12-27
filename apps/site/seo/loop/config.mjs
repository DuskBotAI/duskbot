// the loop's settings: every number it lives by, and the environment names it reads
import os from 'node:os';
import path from 'node:path';
import { seoDir } from '../records.mjs';

export const siteDir = path.join(seoDir, '..');
export const repoDir = path.join(siteDir, '..', '..');

const number = (value, fallback) => (value === undefined || value === '' || !Number.isFinite(Number(value)) ? fallback : Number(value));

export function loadSettings(env = process.env) {
  const home = env.HOME || os.homedir();
  return {
    state: env.DUSK_SEO_STATE || path.join(home, '.local', 'state', 'dusk-seo-loop'),
    siteUrl: (env.SITE_URL || 'https://dusk.bot').replace(/\/+$/, ''),
    liveUrl: (env.DUSK_SEO_LIVE_URL || env.SITE_URL || 'https://dusk.bot').replace(/\/+$/, ''),
    deploy: env.DUSK_SEO_DEPLOY || '',
    branch: env.DUSK_SEO_BRANCH || 'seo/auto',
    base: env.DUSK_SEO_BASE || 'main',
    prBase: env.DUSK_SEO_PR_BASE || 'dev',
    nimbleKey: env.DUSK_NIMBLE_KEY_FILE || path.join(home, '.config', 'nimble', 'key'),
    anyapiKey: env.ANYAPI_API_KEY || '',
    anyapiMonthlyUsd: number(env.DUSK_SEO_ANYAPI_USD, 5),
    writer: env.DUSK_SEO_WRITER || 'codex',
    codex: env.DUSK_SEO_CODEX || 'codex',
    codexModel: env.DUSK_SEO_CODEX_MODEL || 'gpt-6.3-astra',
    codexEffort: env.DUSK_SEO_CODEX_EFFORT || 'xhigh',
    claude: env.DUSK_SEO_CLAUDE || 'claude',
    model: env.DUSK_SEO_MODEL || 'opus',
    python: env.DUSK_SEO_PYTHON || 'python3',
    caps: { claude: number(env.DUSK_SEO_CLAUDE_CAP, 24), codex: number(env.DUSK_SEO_CODEX_CAP, 24), nimble: number(env.DUSK_SEO_NIMBLE_CAP, 300), inspect: number(env.DUSK_SEO_INSPECT_CAP, 400) },
  };
}

// the loop's own pace, always under the caps in seo/growth.json
export const PACE = { newPerDay: 2, newPerWeek: 10, improvePerDay: 4, pageRestDays: 28, retryDays: 14, linkPerDay: 1, mergePerDay: 1 };
// search console settles about three days late
export const LAG_DAYS = 3;
export const JUDGE_DAYS = [14, 28];
export const TRACKED_MAX = { keywords: 200, questions: 24 };
export const RANKS_PER_DAY = 120;
export const RIVALS = ['OpenClaw', 'Rakazo', 'OpenBot', 'Turnstone', 'OpenMausBot', 'Hermes Agent', 'Claude Cowork', 'Manus', 'Lindy', 'Poke', 'Spiritt', 'Zapier', 'n8n', 'Gumloop', 'Relevance AI'];

// whose searches and pages the weekly look for openings reads, three at a time
export const RIVAL_SITES = ['lindy.ai', 'vellum.ai', 'spiritt.ai', 'rakazo.com', 'open.bot', 'simular.ai', 'composio.dev', 'turnstone.bot', 'mausbot.com'];

export const addDays = (day, n) => new Date(Date.parse(`${day}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
export const daysBetween = (a, b) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86400000);

// stops the day: a person has to look
export class NeedsPerson extends Error {}
