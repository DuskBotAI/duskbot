// links from a written page to the pages made from data that are about the same thing: the status of the app it connects, the model or the
// maker it is named after. only what is out (data-pages.json), two at most and none twice, and never because a name is merely mentioned
import { read } from './jobs/data-pages.mjs';

const SERVICE = { googlecalendar: 'google-calendar', googlesheets: 'google-sheets', googledrive: 'google-drive', googledocs: 'google-docs', googletasks: 'google-tasks', excel: 'microsoft-365' };
// the plan pages and price guides of a maker lead to all of its models
const MAKER = [[/^\/ai-plans\/claude$|^\/guides\/claude-api-pricing$/, 'anthropic'], [/^\/ai-plans\/(?:chatgpt|codex)$|^\/guides\/openai-api-pricing$/, 'openai'], [/^\/ai-plans\/gemini$/, 'google'], [/^\/ai-plans\/grok$/, 'xai'], [/^\/ai-plans\/mistral$/, 'mistral']];
// names that mean one thing in an address of ours. plain words stay out: /guides/chatgpt-canvas is not about the school's canvas
const NAMED = 'airtable asana cloudflare databricks discord docker dropbox figma github gitlab gmail gong google-calendar google-docs google-drive google-sheets groq home-assistant hubspot imessage jira linear lovable manus microsoft-copilot microsoft-teams netlify notion openrouter outlook reddit replit roblox salesforce sentry shopify slack stripe supabase telegram todoist trello twilio vercel zapier zoom'.split(' ');
const STATUS = [(n) => `is ${n} down right now?`, (n) => `${n} status`, (n) => `${n} outages, day by day`, (n) => `when ${n} last had trouble`], MODEL = [(n) => `${n}: price and limits`, (n) => `what ${n} costs`, (n) => `${n} by the numbers`];
// where the only page there is covers less than the app's name says, its link says which one it is
const PLAINLY = { '/status/microsoft-365': 'status of microsoft 365 for home', '/status/outlook': 'status of outlook.com, the personal mailbox' };
const spin = (s) => [...s].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);

export function dataLinks(r, { pages = read(), app = r.app } = {}) {
  const out = [], add = (path, words) => { const name = pages[path]; if (!name || out.some((x) => x.path === path)) return; const many = PLAINLY[path] ? [() => PLAINLY[path]] : Array.isArray(words) ? words : [words]; out.push({ path, words: many[spin(r.path + path) % many.length](name.toLowerCase()) }); };
  const own = `${r.path} ${r.keyword || ''} ${r.h1 || ''}`.toLowerCase(), kits = [app?.toolkit, r.action?.toolkit, ...(r.connectors || [])].filter(Boolean);
  // the app of an integration page, and an app that a page is named after
  for (const k of new Set(kits)) { const id = SERVICE[k] || k.replace(/_/g, '-'), name = pages[`/status/${id}`]; if (name && (r.type === 'integration' || r.kind === 'action' || r.kind === 'app' || own.includes(name.toLowerCase()))) add(`/status/${id}`, STATUS); }
  for (const id of NAMED) if (new RegExp(`(^|[/-])${id}(?=$|[/-])`).test(r.path)) add(`/status/${id}`, STATUS);
  // models by their whole name in the address, the longest first, so opus 5.5 is not taken for opus 5
  let left = r.path.replace(/\./g, '-'); for (const p of Object.keys(pages).filter((x) => /^\/models\/[^/]+$/.test(x)).sort((a, b) => b.length - a.length)) { const slug = p.slice(8).replace(/\./g, '-').replace(/[^a-z0-9-]/g, ''), at = new RegExp(`(^|[/-])(?:${slug}|${slug.replace(/^claude-/, '')})(?=$|[/-])`); if (/\d/.test(slug) && slug.length > 4 && at.test(left)) { left = left.replace(at, '$1'); add(p, MODEL); } }
  for (const [at, maker] of MAKER) if (at.test(r.path)) add(`/models/provider/${maker}`, (n) => `every ${n === 'xai' ? 'grok' : n} model and its api price`);
  return out.slice(0, 2);
}
