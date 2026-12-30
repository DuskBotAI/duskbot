// the loop's settings: every number it lives by, and the environment names it reads
import os from 'node:os';
import path from 'node:path';
import { seoDir } from '../records.mjs';

// the loop's own pace, always under the caps in seo/growth.json. each has its name in the environment (README.md)
export const PACE = {
  releaseYoung: 10, releaseStart: 20, releaseHigh: 30, releaseLow: 5, highShare: 0.6, lowShare: 0.4, settledDays: 10,
  writePerDay: 12, stockDays: 2, improvePerDay: 4, linkPerDay: 1, mergePerDay: 1, pageRestDays: 28, retryDays: 14,
};
const PACE_ENV = { releaseYoung: 'RELEASE_YOUNG', releaseStart: 'RELEASE_START', releaseHigh: 'RELEASE_HIGH', releaseLow: 'RELEASE_LOW', highShare: 'RELEASE_HIGH_SHARE', lowShare: 'RELEASE_LOW_SHARE', settledDays: 'RELEASE_SETTLED_DAYS', writePerDay: 'WRITE_PER_DAY', stockDays: 'STOCK_DAYS', improvePerDay: 'IMPROVE_PER_DAY', linkPerDay: 'LINK_PER_DAY', mergePerDay: 'MERGE_PER_DAY', pageRestDays: 'PAGE_REST_DAYS', retryDays: 'RETRY_DAYS' };
export const siteDir = path.join(seoDir, '..');
export const repoDir = path.join(siteDir, '..', '..');

const number = (value, fallback) => (value === undefined || value === '' || !Number.isFinite(Number(value)) ? fallback : Number(value));

export function loadSettings(env = process.env) {
  const home = env.HOME || os.homedir();
  return {
    state: env.DUSK_SEO_STATE || path.join(home, '.local', 'state', 'dusk-seo-loop'),
    siteUrl: (env.SITE_URL || 'https://dusk.bot').replace(/\/+$/, ''),
    liveUrl: (env.DUSK_SEO_LIVE_URL || env.SITE_URL || 'https://dusk.bot').replace(/\/+$/, ''),
    // nimble and anyapi cost money. a rehearsal never calls them: anything that is told of another site than the real one, whatever both addresses say of
    // each other. run.mjs says the same for a dry run
    paid: env.DUSK_PAID !== '0' && [env.SITE_URL, env.DUSK_SEO_LIVE_URL].every((u) => !u || u.replace(/\/+$/, '') === 'https://dusk.bot'),
    deploy: env.DUSK_SEO_DEPLOY || '',
    branch: env.DUSK_SEO_BRANCH || 'seo/auto',
    base: env.DUSK_SEO_BASE || 'main',
    prBase: env.DUSK_SEO_PR_BASE || 'dev',
    nimbleKey: env.DUSK_NIMBLE_KEY_FILE || path.join(home, '.config', 'nimble', 'key'),
    anyapiKey: env.ANYAPI_API_KEY || '',
    anyapiMonthlyUsd: number(env.DUSK_SEO_ANYAPI_USD, 5),
    pace: Object.fromEntries(Object.entries(PACE).map(([k, v]) => [k, number(env[`DUSK_SEO_${PACE_ENV[k]}`], v)])),
    facts: { everyDays: number(env.DUSK_SEO_FACTS_EVERY_DAYS, 7), perDay: number(env.DUSK_SEO_FACTS_PER_DAY, 400), minutes: number(env.DUSK_SEO_FACTS_MINUTES, 10), calls: number(env.DUSK_SEO_FACTS_CALLS, 18), share: number(env.DUSK_SEO_FACTS_MOST_CHANGED, 0.15) },
    factsEffort: env.DUSK_SEO_FACTS_EFFORT || 'medium',
    aeo: env.DUSK_SEO_AEO || 'seo/aeo/track.mjs',
    writer: env.DUSK_SEO_WRITER || 'codex',
    codex: env.DUSK_SEO_CODEX || 'codex',
    codexModel: env.DUSK_SEO_CODEX_MODEL || 'gpt-6.3-astra',
    codexEffort: env.DUSK_SEO_CODEX_EFFORT || 'xhigh',
    claude: env.DUSK_SEO_CLAUDE || 'claude',
    model: env.DUSK_SEO_MODEL || 'opus',
    python: env.DUSK_SEO_PYTHON || 'python3',
    caps: { claude: number(env.DUSK_SEO_CLAUDE_CAP, 40), codex: number(env.DUSK_SEO_CODEX_CAP, 48), nimble: number(env.DUSK_SEO_NIMBLE_CAP, 300), inspect: number(env.DUSK_SEO_INSPECT_CAP, 400) },
  };
}


// search console settles about three days late
export const LAG_DAYS = 3;
export const JUDGE_DAYS = [14, 28];
export const TRACKED_MAX = { keywords: 200, questions: 24 };
export const RANKS_PER_DAY = 120;
export const RIVALS = ['OpenClaw', 'Rakazo', 'OpenBot', 'Turnstone', 'OpenMausBot', 'Hermes Agent', 'Claude Cowork', 'Manus', 'Lindy', 'Poke', 'Spiritt', 'Zapier', 'n8n', 'Gumloop', 'Relevance AI'];

// whose searches and pages the weekly look for openings reads, three at a time
export const RIVAL_SITES = ['lindy.ai', 'vellum.ai', 'spiritt.ai', 'rakazo.com', 'open.bot', 'simular.ai', 'composio.dev', 'turnstone.bot', 'mausbot.com'];

export const omit = (object, keys) => Object.fromEntries(Object.entries(object).filter(([k]) => !keys.includes(k)));
export const addDays = (day, n) => new Date(Date.parse(`${day}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
export const daysBetween = (a, b) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86400000);

// stops the day: a person has to look
export class NeedsPerson extends Error {}
